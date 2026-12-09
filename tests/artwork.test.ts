import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp, createRouter, toWebHandler } from 'h3'
import { migrateTestDb, webHandlerFor } from './helpers'
import { albumRepository, artistRepository, songRepository, audioFileRepository } from '../server/repositories'
import { saveAlbumArtwork } from '../server/services/artwork'
import { storeArtworkFor } from '../server/services/scanner'
import artworkHandler from '../server/api/albums/[id]/artwork.get'
import albumsHandler from '../server/api/albums.get'
import artistsHandler from '../server/api/artists.get'
import songsHandler from '../server/api/songs.get'
import type { ExtractedAudioMetadata } from '../shared/types'

let dir: string
const png = Buffer.from([1, 2, 3])
const handle = toWebHandler(createApp().use(createRouter().get('/albums/:id/artwork', artworkHandler)))
const getArt = (id: string) => handle(new Request(`http://x/albums/${encodeURIComponent(id)}/artwork`))

beforeAll(() => {
  migrateTestDb()
  dir = mkdtempSync(join(tmpdir(), 'art-'))
  process.env.ARTWORK_DIR = dir
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe('saveAlbumArtwork', () => {
  it('guarda, no sobrescribe, rechaza mime y tamano', async () => {
    const a = albumRepository.createAlbum({ title: 'A1' })
    expect(await saveAlbumArtwork(a.id, png, 'image/png')).toBe(true)
    expect(albumRepository.getAlbumById(a.id)!.artworkPath).toBe(`${a.id}.png`)
    expect(existsSync(join(dir, `${a.id}.png`))).toBe(true)
    expect(await saveAlbumArtwork(a.id, png, 'image/jpeg')).toBe(false)
    expect(albumRepository.getAlbumById(a.id)!.artworkPath).toBe(`${a.id}.png`)

    const b = albumRepository.createAlbum({ title: 'A2' })
    await expect(saveAlbumArtwork(b.id, png, 'image/bmp')).rejects.toThrow()
    await expect(saveAlbumArtwork(b.id, Buffer.alloc(10 * 1024 * 1024 + 1), 'image/png')).rejects.toThrow()
    expect(albumRepository.getAlbumById(b.id)!.artworkPath).toBeNull()
    expect(await saveAlbumArtwork(b.id, png, 'image/jpeg')).toBe(true)
    expect(albumRepository.getAlbumById(b.id)!.artworkPath).toBe(`${b.id}.jpg`)
  })
})

describe('GET /api/albums/:id/artwork', () => {
  it('200 con content-type y cache, 404 sin portada, traversal bloqueado', async () => {
    const a = albumRepository.createAlbum({ title: 'E1' })
    expect((await getArt(a.id)).status).toBe(404)
    expect((await getArt('nope')).status).toBe(404)
    await saveAlbumArtwork(a.id, png, 'image/webp')
    const res = await getArt(a.id)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/webp')
    expect(res.headers.get('cache-control')).toBe('private, max-age=86400')
    expect(Buffer.from(await res.arrayBuffer())).toEqual(png)

    writeFileSync(join(dir, '..', 'secret.png'), png)
    const evil = albumRepository.createAlbum({ title: 'E2' })
    albumRepository.setArtworkPath(evil.id, '../secret.png')
    expect((await getArt(evil.id)).status).toBe(404)
    rmSync(join(dir, '..', 'secret.png'), { force: true })

    const gone = albumRepository.createAlbum({ title: 'E3' })
    albumRepository.setArtworkPath(gone.id, 'missing.png')
    expect((await getArt(gone.id)).status).toBe(404)
  })
})

describe('storeArtworkFor', () => {
  const meta = (artwork?: Buffer, artworkMime?: string) =>
    ({ title: 't', durationMs: 1, artwork, artworkMime }) as ExtractedAudioMetadata
  it('guarda si hay portada, ignora errores y ausencia', async () => {
    const a = albumRepository.createAlbum({ title: 'S1' })
    expect(await storeArtworkFor(a.id, meta())).toBe(false)
    expect(await storeArtworkFor(null, meta(png, 'image/png'))).toBe(false)
    expect(await storeArtworkFor(a.id, meta(png, 'image/bmp'))).toBe(false)
    expect(await storeArtworkFor(a.id, meta(png, 'image/png'))).toBe(true)
    expect(await storeArtworkFor(a.id, meta(png, 'image/png'))).toBe(false)
  })
})

describe('listados con conteos y filtros', () => {
  it('albums, artists y songs', async () => {
    const ar = artistRepository.createArtist('Cnt Artist')
    const al = albumRepository.createAlbum({ title: 'Cnt Album', artistId: ar.id })
    const al2 = albumRepository.createAlbum({ title: 'Cnt Album 2', artistId: ar.id })
    for (const [t, albumId] of [['s1', al.id], ['s2', al.id], ['s3', al2.id]] as const) {
      const s = songRepository.createSong({ title: t, artistId: ar.id, albumId })
      audioFileRepository.createAudioFile({ songId: s.id, path: `/x/${t}`, filename: t, format: 'mp3', durationMs: 1, fileSize: 1 })
    }
    await saveAlbumArtwork(al.id, png, 'image/gif')

    const albums = (await (await webHandlerFor('/a', albumsHandler)(new Request('http://x/a'))).json()) as any[]
    const row = albums.find((x) => x.id === al.id)
    expect(row).toMatchObject({ title: 'Cnt Album', artistName: 'Cnt Artist', songCount: 2, hasArtwork: true })
    expect(albums.find((x) => x.id === al2.id)).toMatchObject({ songCount: 1, hasArtwork: false })
    expect(albums.find((x) => x.title === 'E1').artistName).toBeNull()

    const artists = (await (await webHandlerFor('/a', artistsHandler)(new Request('http://x/a'))).json()) as any[]
    expect(artists.find((x) => x.id === ar.id)).toMatchObject({ name: 'Cnt Artist', albumCount: 2, songCount: 3 })

    const sh = webHandlerFor('/s', songsHandler)
    const q = async (qs: string) => sh(new Request(`http://x/s${qs}`))
    const byAlbum = (await (await q(`?albumId=${al.id}`)).json()) as any[]
    expect(byAlbum.map((s) => s.title).sort()).toEqual(['s1', 's2'])
    expect((await (await q(`?artistId=${ar.id}`)).json()) as any[]).toHaveLength(3)
    expect((await (await q(`?artistId=${ar.id}&albumId=${al2.id}&q=s3`)).json()) as any[]).toHaveLength(1)
    expect((await q('?albumId=')).status).toBe(400)
    expect((await q('?artistId=a&artistId=b')).status).toBe(400)
  })
})
