import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createApp, createRouter, toWebHandler } from 'h3'
import { migrateTestDb } from './helpers'
import { db } from '../server/database'
import * as schema from '../server/database/schema'
import { artistRepository, audioFileRepository, excludedFileRepository, songRepository } from '../server/repositories'
import getHandler from '../server/api/library/duplicates.get'
import deleteHandler from '../server/api/library/duplicates.delete'

const handle = toWebHandler(createApp().use(createRouter()
  .get('/d', getHandler)
  .delete('/d', deleteHandler)))

const find = async () => (await handle(new Request('http://x/d'))).json() as Promise<any>
const remove = (body: unknown) => handle(new Request('http://x/d', {
  method: 'DELETE',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
}))

let root: string
const artist = () => artistRepository.createArtist('Eve')

function addFile(songId: string, path: string, o: { checksum?: string | null, format?: 'mp3' | 'flac', durationMs?: number, bitrate?: number, fileSize?: number } = {}) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, 'x')
  return audioFileRepository.createAudioFile({
    songId, path, filename: path, format: o.format ?? 'mp3', durationMs: o.durationMs ?? 200_000,
    bitrate: o.bitrate ?? 192_000, fileSize: o.fileSize ?? 100, checksum: o.checksum === undefined ? 'c' + path : o.checksum,
  })
}

beforeAll(migrateTestDb)
beforeEach(() => {
  for (const table of [schema.playlists, schema.songs, schema.artists, schema.excludedFiles]) db.delete(table).run()
  root = mkdtempSync(join(tmpdir(), 'mp-dup-'))
  process.env.LIBRARY_ROOTS = root
})
afterAll(() => { delete process.env.LIBRARY_ROOTS })

describe('GET /api/library/duplicates: copias identicas', () => {
  it('agrupa archivos con el mismo checksum dentro de una cancion y propone conservar la ruta mas corta', async () => {
    const song = songRepository.createSong({ title: 'Alones', artistId: artist().id })
    addFile(song.id, join(root, 'a_1.mp3'), { checksum: 'same', fileSize: 500 })
    const keep = addFile(song.id, join(root, 'a.mp3'), { checksum: 'same', fileSize: 500 })
    addFile(song.id, join(root, 'other.flac'), { checksum: 'other', format: 'flac' })
    const res = await find()
    expect(res.identical).toHaveLength(1)
    const group = res.identical[0]
    expect(group).toMatchObject({ title: 'Alones', artistName: 'Eve' })
    expect(group.items.map((i: any) => [i.files[0].audioFileId, i.keep])).toEqual([[keep.id, true], [expect.any(String), false]])
    expect(res.reclaimableBytes).toBe(500)
    expect(res.similar).toEqual([])
  })

  it('sin copias no hay grupos', async () => {
    const song = songRepository.createSong({ title: 'Solo' })
    addFile(song.id, join(root, 'solo.mp3'))
    expect(await find()).toEqual({ identical: [], similar: [], reclaimableBytes: 0 })
  })
})

describe('GET /api/library/duplicates: posibles duplicados', () => {
  const two = (a: { d?: number, format?: 'mp3' | 'flac', bitrate?: number } = {}, b: { d?: number, format?: 'mp3' | 'flac', bitrate?: number } = {}, titles: [string, string] = ['Night Dancer', ' night  dancer ']) => {
    const { id } = artist()
    const s1 = songRepository.createSong({ title: titles[0], artistId: id })
    const s2 = songRepository.createSong({ title: titles[1], artistId: id })
    const f1 = addFile(s1.id, join(root, 'one.mp3'), { durationMs: a.d ?? 211_000, format: a.format, bitrate: a.bitrate })
    const f2 = addFile(s2.id, join(root, 'two.mp3'), { durationMs: b.d ?? 210_000, format: b.format, bitrate: b.bitrate })
    return { s1, s2, f1, f2 }
  }

  it('une canciones con el mismo titulo normalizado y artista si la duracion difiere 3 s o menos', async () => {
    const { f1, f2 } = two({ d: 213_000 }, { d: 210_000 })
    const res = await find()
    expect(res.similar).toHaveLength(1)
    expect(res.similar[0].items.flatMap((i: any) => i.files.map((f: any) => f.audioFileId)).sort()).toEqual([f1.id, f2.id].sort())
  })

  it('no las une si la duracion difiere mas de 3 s', async () => {
    two({ d: 214_000 }, { d: 210_000 })
    expect((await find()).similar).toEqual([])
  })

  it('propone conservar el de mejor calidad: flac, luego bitrate', async () => {
    const { f1 } = two({ format: 'flac' }, { format: 'mp3', bitrate: 320_000 })
    const keeper = (await find()).similar[0].items.find((i: any) => i.keep)
    expect(keeper.files[0].audioFileId).toBe(f1.id)
  })

  it('ignora Unknown Title y canciones sin artista', async () => {
    two({}, {}, ['Unknown Title', 'unknown title'])
    const s1 = songRepository.createSong({ title: 'Same' })
    const s2 = songRepository.createSong({ title: 'Same' })
    addFile(s1.id, join(root, 'n1.mp3'))
    addFile(s2.id, join(root, 'n2.mp3'))
    expect((await find()).similar).toEqual([])
  })
})

describe('DELETE /api/library/duplicates', () => {
  const identical = () => {
    const song = songRepository.createSong({ title: 'Alones', artistId: artist().id })
    const a = addFile(song.id, join(root, 'a.mp3'), { checksum: 'same' })
    const b = addFile(song.id, join(root, 'a_1.mp3'), { checksum: 'same' })
    return { song, a, b }
  }

  it('quita solo la copia elegida de la biblioteca y la excluye del escaneo', async () => {
    const { song, a, b } = identical()
    const res = await remove({ audioFileIds: [b.id], fromDisk: false })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ audioFileIds: [b.id] })
    expect(audioFileRepository.listBySong(song.id).map(f => f.id)).toEqual([a.id])
    expect(excludedFileRepository.isExcluded(b.path)).toBe(true)
    expect(existsSync(b.path)).toBe(true)
  })

  it('con fromDisk borra solo ese archivo', async () => {
    const { a, b } = identical()
    expect((await remove({ audioFileIds: [b.id], fromDisk: true })).status).toBe(200)
    expect(existsSync(b.path)).toBe(false)
    expect(existsSync(a.path)).toBe(true)
  })

  it('rechaza dejar un grupo sin ningun archivo', async () => {
    const { a, b } = identical()
    expect((await remove({ audioFileIds: [a.id, b.id], fromDisk: false })).status).toBe(400)
    expect(audioFileRepository.getAudioFileById(a.id)).toBeDefined()
    expect(existsSync(a.path)).toBe(true)
  })

  it('rechaza ids que no pertenecen a ningun grupo y cuerpos invalidos', async () => {
    const solo = songRepository.createSong({ title: 'Solo' })
    const f = addFile(solo.id, join(root, 'solo.mp3'))
    expect((await remove({ audioFileIds: [f.id], fromDisk: false })).status).toBe(400)
    expect((await remove({ audioFileIds: [], fromDisk: false })).status).toBe(400)
    expect((await remove({ audioFileIds: ['x'] })).status).toBe(400)
  })

  it('en posibles duplicados quita la cancion entera y conserva la otra', async () => {
    const { id } = artist()
    const keep = songRepository.createSong({ title: 'Night', artistId: id })
    const drop = songRepository.createSong({ title: 'night', artistId: id })
    addFile(keep.id, join(root, 'k.flac'), { format: 'flac' })
    const d1 = addFile(drop.id, join(root, 'd1.mp3'), { checksum: 'x' })
    const d2 = addFile(drop.id, join(root, 'd2.mp3'), { checksum: 'x' })
    const res = await remove({ audioFileIds: [d1.id, d2.id], fromDisk: false })
    expect(res.status).toBe(200)
    expect(songRepository.getSongById(drop.id)).toBeUndefined()
    expect(songRepository.getSongById(keep.id)).toBeDefined()
  })

  it('rechaza quitar solo una parte de una cancion en posibles duplicados', async () => {
    const { id } = artist()
    const keep = songRepository.createSong({ title: 'Night', artistId: id })
    const drop = songRepository.createSong({ title: 'night', artistId: id })
    addFile(keep.id, join(root, 'k.mp3'))
    const d1 = addFile(drop.id, join(root, 'd1.mp3'), { checksum: 'x' })
    addFile(drop.id, join(root, 'd2.mp3'), { checksum: 'y' })
    expect((await remove({ audioFileIds: [d1.id], fromDisk: false })).status).toBe(400)
  })
})
