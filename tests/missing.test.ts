import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createApp, createRouter, toWebHandler } from 'h3'
import { migrateTestDb } from './helpers'
import { db } from '../server/database'
import * as schema from '../server/database/schema'
import {
  albumRepository,
  artistRepository,
  audioFileRepository,
  genreRepository,
  historyRepository,
  libraryFolderRepository,
  playbackRepository,
  playlistRepository,
  songRepository,
} from '../server/repositories'
import { runLibraryScan } from '../server/utils/run-scan'
import type { MissingPreview } from '../shared/types'

let release: () => void = () => {}
vi.mock('../server/services/scanner', () => ({
  scanFolder: vi.fn(() => new Promise((resolve) => { release = () => resolve({}) })),
}))

const { default: getHandler } = await import('../server/api/library/missing.get')
const { default: deleteHandler } = await import('../server/api/library/missing.delete')
const handle = toWebHandler(createApp().use(createRouter()
  .get('/api/library/missing', getHandler)
  .delete('/api/library/missing', deleteHandler)))

const preview = async () => (await (await handle(new Request('http://x/api/library/missing'))).json()) as MissingPreview
const remove = (body: unknown) => handle(new Request('http://x/api/library/missing', {
  method: 'DELETE',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
}))

let base: string
let root: string

function touch(path: string) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, 'x')
  return path
}

const addFile = (songId: string, path: string) =>
  audioFileRepository.createAudioFile({ songId, path, filename: 'a.mp3', format: 'mp3', durationMs: 1, fileSize: 1 })

function addSong(path: string, title = 'Uno') {
  const artist = artistRepository.findOrCreateArtist(`Artista ${title}`)
  const album = albumRepository.createAlbum({ title: `Album ${title}`, artistId: artist.id })
  const song = songRepository.createSong({ title, artistId: artist.id, albumId: album.id })
  const file = addFile(song.id, touch(path))
  const playlist = playlistRepository.createPlaylist({ name: title })
  playlistRepository.addSongToPlaylist(playlist.id, song.id)
  songRepository.setSongGenres(song.id, genreRepository.findOrCreateGenres(['Rock']).map((g) => g.id))
  historyRepository.addPlay(song.id, file.id)
  playbackRepository.upsertPlaybackState({ songId: song.id, audioFileId: file.id, positionMs: 500 })
  return { song, file, album, artist, playlist }
}

const count = (table: Parameters<ReturnType<typeof db.select>['from']>[0]) => db.select().from(table).all().length

beforeAll(migrateTestDb)
beforeEach(() => {
  for (const table of [schema.playbackState, schema.playlists, schema.songs, schema.albums, schema.artists, schema.genres, schema.libraryFolders]) {
    db.delete(table).run()
  }
  if (base) rmSync(base, { recursive: true, force: true })
  base = mkdtempSync(join(tmpdir(), 'missing-'))
  root = join(base, 'musica')
  touch(join(root, 'otra.txt'))
  process.env.LIBRARY_ROOTS = root
})
afterAll(() => rmSync(base, { recursive: true, force: true }))

describe('archivos que faltan', () => {
  it('borrado: quita cancion, dependencias y huerfanos', async () => {
    const gone = addSong(join(root, 'disco', 'a.mp3'))
    const kept = addSong(join(root, 'b.mp3'), 'Dos')
    playbackRepository.upsertPlaybackState({ songId: gone.song.id, audioFileId: gone.file.id })
    rmSync(dirname(gone.file.path), { recursive: true })

    const found = await preview()
    expect(found).toMatchObject({ songsRemoved: 1, playlistsAffected: 1, unknown: [] })
    expect(found.missing).toEqual([{ audioFileId: gone.file.id, songId: gone.song.id, title: 'Uno', artistName: 'Artista Uno', path: gone.file.path }])

    expect(await (await remove({ audioFileIds: [gone.file.id] })).json()).toEqual({ removedFiles: 1, removedSongs: 1 })
    expect(songRepository.getSongById(gone.song.id)).toBeUndefined()
    expect(songRepository.getSongById(kept.song.id)).toBeDefined()
    expect([schema.audioFiles, schema.albums, schema.artists, schema.playlistSongs, schema.playHistory, schema.songGenres].map(count)).toEqual([1, 1, 1, 1, 1, 1])
    expect(playbackRepository.getPlaybackState()).toMatchObject({ songId: null, audioFileId: null, positionMs: 0 })
    expect(genreRepository.listGenres()).toMatchObject([{ name: 'Rock', songCount: 1 }])
    expect(existsSync(kept.file.path)).toBe(true)
  })

  it('movido: la cancion sobrevive en su playlist y se repuntan historial y estado', async () => {
    const { song, file, playlist } = addSong(join(root, 'viejo', 'a.mp3'))
    const moved = join(root, 'nuevo', 'a.mp3')
    mkdirSync(dirname(moved))
    renameSync(file.path, moved)
    rmSync(dirname(file.path), { recursive: true })
    const next = addFile(song.id, moved)

    expect(await preview()).toMatchObject({ songsRemoved: 0, playlistsAffected: 0 })
    expect(await (await remove({ audioFileIds: [file.id] })).json()).toEqual({ removedFiles: 1, removedSongs: 0 })
    expect(playlistRepository.listPlaylistSongs(playlist.id)).toMatchObject([{ songId: song.id, audioFileId: next.id }])
    expect(historyRepository.listRecentSongs(10)).toMatchObject([{ id: song.id, audioFileId: next.id }])
    expect(playbackRepository.getPlaybackState()).toMatchObject({ songId: song.id, audioFileId: next.id, positionMs: 500 })
    expect(existsSync(moved)).toBe(true)
  })

  const unjudgeable = async (id: string) => {
    const found = await preview()
    expect(found.missing).toEqual([])
    expect(found.unknown.map((f) => f.audioFileId)).toEqual([id])
    expect(await (await remove({ audioFileIds: [id] })).json()).toEqual({ removedFiles: 0, removedSongs: 0 })
    expect(count(schema.audioFiles)).toBe(1)
  }

  it('carpeta registrada desaparecida, aunque el root siga', async () => {
    const folder = join(root, 'usb')
    const { file } = addSong(join(folder, 'x', 'a.mp3'))
    libraryFolderRepository.registerFolder(folder)
    rmSync(folder, { recursive: true })
    await unjudgeable(file.id)
  })

  it('root desaparecido', async () => {
    const { file } = addSong(join(root, 'a.mp3'))
    rmSync(root, { recursive: true })
    await unjudgeable(file.id)
  })

  it('punto de montaje vacio', async () => {
    const mount = join(root, 'mnt')
    const { file } = addSong(join(mount, 'x', 'a.mp3'))
    rmSync(join(mount, 'x'), { recursive: true })
    await unjudgeable(file.id)
  })

  it('fuera de carpetas y roots sin directorio padre', async () => {
    const { file } = addSong(join(base, 'suelto', 'a.mp3'))
    rmSync(dirname(file.path), { recursive: true })
    await unjudgeable(file.id)
  })

  it('enlace simbolico roto hacia otro disco', async () => {
    const disk = join(base, 'disco')
    touch(join(disk, 'a.mp3'))
    symlinkSync(disk, join(root, 'enlace'))
    const { file } = addSong(join(root, 'enlace', 'a.mp3'))
    rmSync(disk, { recursive: true })
    await unjudgeable(file.id)
  })

  it.skipIf(process.getuid?.() === 0)('EACCES no cuenta como inexistente', async () => {
    const dir = join(root, 'privado')
    const { file } = addSong(join(dir, 'a.mp3'))
    chmodSync(dir, 0)
    try {
      await unjudgeable(file.id)
    } finally {
      chmodSync(dir, 0o755)
    }
  })

  it('no borra un archivo que volvio ni ids desconocidos', async () => {
    const { file } = addSong(join(root, 'a.mp3'))
    rmSync(file.path)
    expect((await preview()).missing).toHaveLength(1)
    touch(file.path)
    const res = await remove({ audioFileIds: [file.id, 'nope'] })
    expect(await res.json()).toEqual({ removedFiles: 0, removedSongs: 0 })
    expect(count(schema.songs)).toBe(1)
  })

  it('400 con body invalido', async () => {
    for (const body of [null, {}, { audioFileIds: [] }, { audioFileIds: 'a' }, { audioFileIds: [1] }, { audioFileIds: [''] }]) {
      expect((await remove(body)).status).toBe(400)
    }
  })

  it('409 con escaneo en curso', async () => {
    const { file } = addSong(join(root, 'a.mp3'))
    rmSync(file.path)
    const scan = runLibraryScan(root)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect((await remove({ audioFileIds: [file.id] })).status).toBe(409)
    expect(count(schema.songs)).toBe(1)
    release()
    await scan
  })
})
