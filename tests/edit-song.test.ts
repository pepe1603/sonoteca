import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp, createRouter, toWebHandler } from 'h3'
import { migrateTestDb } from './helpers'
import { db } from '../server/database'
import * as schema from '../server/database/schema'
import { albumRepository, artistRepository, songRepository } from '../server/repositories'
import getHandler from '../server/api/songs/[id].get'
import patchHandler from '../server/api/songs/[id].patch'

const handle = toWebHandler(createApp().use(createRouter()
  .get('/s/:id', getHandler)
  .patch('/s/:id', patchHandler)))

const get = (id: string) => handle(new Request(`http://x/s/${id}`))
const patch = (id: string, body: unknown) => handle(new Request(`http://x/s/${id}`, {
  method: 'PATCH',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
}))
const artists = () => db.select().from(schema.artists).all()
const albums = () => db.select().from(schema.albums).all()

let song: ReturnType<typeof songRepository.createSong>
let artist: ReturnType<typeof artistRepository.createArtist>
let album: ReturnType<typeof albumRepository.createAlbum>

beforeAll(migrateTestDb)
beforeEach(() => {
  for (const table of [schema.songs, schema.albums, schema.artists]) db.delete(table).run()
  artist = artistRepository.createArtist('Eve')
  album = albumRepository.createAlbum({ title: 'Single', artistId: artist.id })
  song = songRepository.createSong({ title: 'Kaikai Kitan', artistId: artist.id, albumId: album.id, trackNumber: 1 })
})

describe('GET /api/songs/:id', () => {
  it('devuelve los campos editables', async () => {
    expect(await (await get(song.id)).json()).toEqual({ id: song.id, title: 'Kaikai Kitan', artistName: 'Eve', albumTitle: 'Single', albumId: album.id, trackNumber: 1 })
  })
  it('404 si no existe', async () => {
    expect((await get('nope')).status).toBe(404)
  })
})

describe('PATCH /api/songs/:id', () => {
  it('cambia el titulo y deja lo demas', async () => {
    const res = await patch(song.id, { title: '  Nuevo  ' })
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ title: 'Nuevo', artistName: 'Eve', albumTitle: 'Single', trackNumber: 1 })
  })

  it('un artista nuevo se crea y uno existente se reutiliza', async () => {
    const other = artistRepository.createArtist('Ado')
    await patch(song.id, { artist: 'Ado' })
    expect(songRepository.getSongById(song.id)!.artistId).toBe(other.id)
    await patch(song.id, { artist: 'Nuevo Artista' })
    expect(artists().map(a => a.name)).toEqual(['Nuevo Artista'])
  })

  it('un album con el mismo titulo y artista se une al existente', async () => {
    const other = songRepository.createSong({ title: 'Otra', artistId: artist.id })
    const res = await patch(other.id, { album: 'Single' })
    expect(await res.json()).toMatchObject({ albumId: album.id })
    expect(albums()).toHaveLength(1)
  })

  it('un album nuevo se crea con el artista de la cancion', async () => {
    const res = await patch(song.id, { album: 'Otro' })
    const { albumId } = await res.json()
    expect(albumId).not.toBe(album.id)
    expect(albums().find(a => a.id === albumId)).toMatchObject({ title: 'Otro', artistId: artist.id })
  })

  it('vaciar el album lo quita y borra el album y el artista huerfanos', async () => {
    const res = await patch(song.id, { album: '', artist: null })
    expect(await res.json()).toMatchObject({ albumId: null, albumTitle: null, artistName: null })
    expect(albums()).toEqual([])
    expect(artists()).toEqual([])
  })

  it('no borra un album o artista que aun tienen canciones', async () => {
    songRepository.createSong({ title: 'Otra', artistId: artist.id, albumId: album.id })
    await patch(song.id, { album: 'Otro', artist: 'Ado' })
    expect(albums().map(a => a.id)).toContain(album.id)
    expect(artists().map(a => a.name)).toContain('Eve')
  })

  it('numero de pista valido, vacio e invalido', async () => {
    expect(await (await patch(song.id, { trackNumber: 7 })).json()).toMatchObject({ trackNumber: 7 })
    expect(await (await patch(song.id, { trackNumber: null })).json()).toMatchObject({ trackNumber: null })
    for (const trackNumber of [0, -1, 1.5, 1000, '3']) {
      expect((await patch(song.id, { trackNumber })).status, String(trackNumber)).toBe(400)
    }
  })

  it('rechaza datos invalidos y no cambia nada', async () => {
    for (const body of [{ title: '' }, { title: '   ' }, { title: 5 }, { artist: 5 }, { album: 'x'.repeat(300) }, { title: 'x'.repeat(400) }, [], 'x']) {
      expect((await patch(song.id, body)).status, JSON.stringify(body)).toBe(400)
    }
    expect(songRepository.getSongById(song.id)!.title).toBe('Kaikai Kitan')
  })

  it('404 si la cancion no existe', async () => {
    expect((await patch('nope', { title: 'x' })).status).toBe(404)
  })

  it('actualiza updatedAt', async () => {
    const before = songRepository.getSongById(song.id)!.updatedAt.getTime()
    await new Promise(r => setTimeout(r, 5))
    await patch(song.id, { title: 'Otro' })
    expect(songRepository.getSongById(song.id)!.updatedAt.getTime()).toBeGreaterThan(before)
  })
})
