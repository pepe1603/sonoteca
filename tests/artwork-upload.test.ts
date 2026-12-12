import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp, createRouter, toWebHandler } from 'h3'
import { migrateTestDb } from './helpers'
import { albumRepository } from '../server/repositories'
import { storeArtworkFor } from '../server/services/scanner'
import getHandler from '../server/api/albums/[id]/artwork.get'
import putHandler from '../server/api/albums/[id]/artwork.put'
import type { ExtractedAudioMetadata } from '../shared/types'

let dir: string
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('png-body')])
const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.from('jpg-body')])
const handle = toWebHandler(createApp().use(createRouter()
  .get('/albums/:id/artwork', getHandler)
  .put('/albums/:id/artwork', putHandler)))
const url = (id: string) => `http://x/albums/${id}/artwork`
const put = (id: string, body: Buffer | undefined, type = 'image/png') =>
  handle(new Request(url(id), { method: 'PUT', body: body as any, headers: { 'content-type': type } }))

beforeAll(() => {
  migrateTestDb()
  dir = mkdtempSync(join(tmpdir(), 'artput-'))
  process.env.ARTWORK_DIR = dir
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe('PUT /api/albums/:id/artwork', () => {
  it('sube, sirve y reemplaza borrando el archivo anterior', async () => {
    const a = albumRepository.createAlbum({ title: 'U1' })
    expect((await put(a.id, png)).status).toBe(200)
    expect(albumRepository.getAlbumById(a.id)!.artworkPath).toBe(`${a.id}.png`)
    const res = await handle(new Request(url(a.id)))
    expect(Buffer.from(await res.arrayBuffer())).toEqual(png)

    expect((await put(a.id, jpg, 'image/jpeg')).status).toBe(200)
    expect(albumRepository.getAlbumById(a.id)!.artworkPath).toBe(`${a.id}.jpg`)
    expect(existsSync(join(dir, `${a.id}.png`))).toBe(false)
    expect(existsSync(join(dir, `${a.id}.jpg`))).toBe(true)
  })

  it('rechaza album inexistente, mime, bytes falsos, vacio y grande', async () => {
    const a = albumRepository.createAlbum({ title: 'U2' })
    expect((await put('nope', png)).status).toBe(404)
    expect((await put(a.id, png, 'image/bmp')).status).toBe(415)
    expect((await put(a.id, jpg, 'image/png')).status).toBe(415)
    expect((await put(a.id, undefined)).status).toBe(400)
    expect((await put(a.id, Buffer.concat([png, Buffer.alloc(10 * 1024 * 1024)]))).status).toBe(413)
    expect(albumRepository.getAlbumById(a.id)!.artworkPath).toBeNull()
  })

  it('el scanner no pisa una portada manual', async () => {
    const a = albumRepository.createAlbum({ title: 'U3' })
    await put(a.id, png)
    const meta = { title: 't', durationMs: 1, artwork: Buffer.from([1]), artworkMime: 'image/jpeg' } as ExtractedAudioMetadata
    expect(await storeArtworkFor(a.id, meta)).toBe(false)
    expect(albumRepository.getAlbumById(a.id)!.artworkPath).toBe(`${a.id}.png`)
  })
})
