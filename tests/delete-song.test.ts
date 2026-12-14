import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createApp, createRouter, toWebHandler } from 'h3'
import { migrateTestDb } from './helpers'
import { db } from '../server/database'
import * as schema from '../server/database/schema'
import { audioFileRepository, excludedFileRepository, playlistRepository, songRepository } from '../server/repositories'
import { scanFolder } from '../server/services/scanner'
import infoHandler from '../server/api/audio/[audioFileId]/index.get'
import deleteHandler from '../server/api/audio/[audioFileId]/index.delete'
import excludedGet from '../server/api/library/excluded.get'
import excludedDelete from '../server/api/library/excluded.delete'

const handle = toWebHandler(createApp().use(createRouter()
  .get('/audio/:audioFileId', infoHandler)
  .delete('/audio/:audioFileId', deleteHandler)
  .get('/excluded', excludedGet)
  .delete('/excluded', excludedDelete)))

const remove = (id: string, body: unknown) => handle(new Request(`http://x/audio/${id}`, {
  method: 'DELETE',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
}))

let base: string
let root: string

function touch(path: string, content = 'x') {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
  return path
}

function add(songId: string, path: string, checksum: string) {
  return audioFileRepository.createAudioFile({ songId, path, filename: path, format: 'mp3', durationMs: 1, fileSize: 1, checksum })
}

function seed(dir = root) {
  const song = songRepository.createSong({ title: 'Alones' })
  const a = add(song.id, touch(join(dir, 'a.mp3')), 'same')
  const b = add(song.id, touch(join(dir, 'a_1.mp3')), 'same')
  const flac = add(song.id, touch(join(dir, 'a.flac')), 'other')
  const playlist = playlistRepository.createPlaylist({ name: 'p' })
  playlistRepository.addSongToPlaylist(playlist.id, song.id)
  return { song, a, b, flac, playlist }
}

beforeAll(migrateTestDb)
beforeEach(() => {
  for (const table of [schema.playlists, schema.songs, schema.excludedFiles]) db.delete(table).run()
  base = mkdtempSync(join(tmpdir(), 'mp-delete-'))
  root = join(base, 'music')
  mkdirSync(root)
  process.env.LIBRARY_ROOTS = root
})
afterAll(() => { delete process.env.LIBRARY_ROOTS })

describe('GET /api/audio/:id', () => {
  it('lista las rutas de la fila y sus copias identicas', async () => {
    const { a, b } = seed()
    const res = await (await handle(new Request(`http://x/audio/${a.id}`))).json()
    expect(res).toEqual({ paths: [a.path, b.path].sort() })
  })
  it('404 si no existe', async () => {
    expect((await handle(new Request('http://x/audio/nope'))).status).toBe(404)
  })
})

describe('DELETE /api/audio/:id', () => {
  it('fromDisk borra la fila y sus copias y deja el otro formato', async () => {
    const { a, b, flac, song, playlist } = seed()
    const res = await (await remove(a.id, { fromDisk: true })).json()
    expect(res.audioFileIds.sort()).toEqual([a.id, b.id].sort())
    expect([a.path, b.path, flac.path].map((p) => existsSync(p))).toEqual([false, false, true])
    expect(songRepository.getSongById(song.id)).toBeDefined()
    expect(playlistRepository.listPlaylistSongs(playlist.id)).toHaveLength(1)
  })

  it('quitar de la biblioteca deja los archivos y el escaneo no los vuelve a anadir', async () => {
    const song = songRepository.createSong({ title: 'Solo' })
    const file = add(song.id, touch(join(root, 'solo.mp3')), 'solo')
    const playlist = playlistRepository.createPlaylist({ name: 'p' })
    playlistRepository.addSongToPlaylist(playlist.id, song.id)

    expect((await remove(file.id, { fromDisk: false })).status).toBe(200)
    expect(existsSync(file.path)).toBe(true)
    expect(songRepository.getSongById(song.id)).toBeUndefined()
    expect(playlistRepository.listPlaylistSongs(playlist.id)).toHaveLength(0)

    const scan = await scanFolder(root)
    expect(scan.added).toBe(0)
    expect(audioFileRepository.getAudioFileByPath(file.path)).toBeUndefined()
  })

  it('volver a incluir vacia la lista de excluidos', async () => {
    const { a } = seed()
    await remove(a.id, { fromDisk: false })
    expect(await (await handle(new Request('http://x/excluded'))).json()).toEqual({ count: 2 })
    expect(await (await handle(new Request('http://x/excluded', { method: 'DELETE' }))).json()).toEqual({ restored: 2 })
    expect(excludedFileRepository.isExcluded(a.path)).toBe(false)
  })

  it.each([undefined, {}, { fromDisk: 'true' }, { fromDisk: 1 }])('400 con cuerpo %j y no toca nada', async (body) => {
    const { a } = seed()
    expect((await remove(a.id, body)).status).toBe(400)
    expect(existsSync(a.path)).toBe(true)
    expect(audioFileRepository.getAudioFileById(a.id)).toBeDefined()
  })

  it('403 fuera de las carpetas de musica y no borra nada', async () => {
    const { a, b } = seed(join(base, 'outside'))
    expect((await remove(a.id, { fromDisk: true })).status).toBe(403)
    expect(existsSync(a.path) && existsSync(b.path)).toBe(true)
    expect(audioFileRepository.getAudioFileById(a.id)).toBeDefined()
  })

  it('403 si la carpeta es un enlace que sale de las carpetas de musica', async () => {
    const real = touch(join(base, 'outside', 'z.mp3'))
    symlinkSync(join(base, 'outside'), join(root, 'link'))
    const song = songRepository.createSong({ title: 'Z' })
    const file = add(song.id, join(root, 'link', 'z.mp3'), 'z')
    expect((await remove(file.id, { fromDisk: true })).status).toBe(403)
    expect(existsSync(real)).toBe(true)
  })

  it('422 si no se puede saber si el archivo existe, y no borra ninguna copia', async () => {
    const { a, b } = seed()
    rmSync(b.path)
    symlinkSync(join(base, 'nowhere'), b.path)
    expect((await remove(a.id, { fromDisk: true })).status).toBe(422)
    expect(existsSync(a.path)).toBe(true)
  })

  it('una copia que ya no esta se quita de la biblioteca igualmente', async () => {
    const { a, b } = seed()
    rmSync(b.path)
    expect((await remove(a.id, { fromDisk: true })).status).toBe(200)
    expect(audioFileRepository.getAudioFileById(b.id)).toBeUndefined()
  })
})
