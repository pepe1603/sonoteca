import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { migrateTestDb, webHandlerFor } from './helpers'
import { songRepository, audioFileRepository } from '../server/repositories'
import streamHandler from '../server/api/audio/[audioFileId]/stream.get'

const content = Buffer.from('0123456789abcdefghij')
let dir: string
let id: string
let handle: ReturnType<typeof webHandlerFor>

const get = (path: string, range?: string) =>
  handle(new Request(`http://x${path}`, range ? { headers: { range } } : undefined))

beforeAll(() => {
  migrateTestDb()
  dir = mkdtempSync(join(tmpdir(), 'stream-'))
  const path = join(dir, 'a.mp3')
  writeFileSync(path, content)
  const song = songRepository.createSong({ title: 'S' })
  id = audioFileRepository.createAudioFile({
    songId: song.id, path, filename: 'a.mp3', format: 'mp3', durationMs: 1000, fileSize: content.length,
  }).id
  handle = webHandlerFor('/audio/:audioFileId/stream', streamHandler)
})

afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe('stream', () => {
  it('200 sin Range', async () => {
    const res = await get(`/audio/${id}/stream`)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-length')).toBe('20')
    expect(Buffer.from(await res.arrayBuffer())).toEqual(content)
  })

  it('206 bytes=0-9', async () => {
    const res = await get(`/audio/${id}/stream`, 'bytes=0-9')
    expect(res.status).toBe(206)
    expect(res.headers.get('content-range')).toBe('bytes 0-9/20')
    expect((await res.arrayBuffer()).byteLength).toBe(10)
  })

  it('206 sufijo bytes=-5', async () => {
    const res = await get(`/audio/${id}/stream`, 'bytes=-5')
    expect(res.status).toBe(206)
    expect(res.headers.get('content-range')).toBe('bytes 15-19/20')
    expect(Buffer.from(await res.arrayBuffer()).toString()).toBe('fghij')
  })

  it('416 fuera de limites', async () => {
    const res = await get(`/audio/${id}/stream`, 'bytes=100-200')
    expect(res.status).toBe(416)
    expect(res.headers.get('content-range')).toBe('bytes */20')
  })

  it('404 id inexistente', async () => {
    expect((await get('/audio/nope/stream')).status).toBe(404)
  })
})
