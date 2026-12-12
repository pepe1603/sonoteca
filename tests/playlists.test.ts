import { beforeAll, describe, expect, it } from 'vitest'
import { createApp, createRouter, toWebHandler } from 'h3'
import { migrateTestDb } from './helpers'
import { albumRepository, artistRepository, audioFileRepository, songRepository } from '../server/repositories'
import create from '../server/api/playlists/index.post'
import patch from '../server/api/playlists/[id].patch'
import listEntries from '../server/api/playlists/[id]/songs/index.get'
import addEntry from '../server/api/playlists/[id]/songs/index.post'
import reorder from '../server/api/playlists/[id]/songs/index.patch'
import removeEntry from '../server/api/playlists/[id]/songs/[entryId].delete'

const app = createApp()
app.use(createRouter()
  .post('/p', create)
  .patch('/p/:id', patch)
  .get('/p/:id/songs', listEntries)
  .post('/p/:id/songs', addEntry)
  .patch('/p/:id/songs', reorder)
  .delete('/p/:id/songs/:entryId', removeEntry))
const handle = toWebHandler(app)

async function call(method: string, path: string, body?: unknown) {
  const res = await handle(new Request(`http://x${path}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }))
  return { status: res.status, statusText: res.statusText, data: await res.json() as any }
}

let songId = ''
let bareSongId = ''

beforeAll(() => {
  migrateTestDb()
  const artist = artistRepository.createArtist('Queen')
  const album = albumRepository.createAlbum({ title: 'Opera', artistId: artist.id })
  songId = songRepository.createSong({ title: 'One', artistId: artist.id, albumId: album.id }).id
  audioFileRepository.createAudioFile({ songId, path: '/x/1.mp3', filename: '1.mp3', format: 'mp3', durationMs: 5, fileSize: 1 })
  bareSongId = songRepository.createSong({ title: 'Two' }).id
})

const newPlaylist = async () => (await call('POST', '/p', { name: 'L' })).data.id as string
const add = async (id: string, song = songId) => (await call('POST', `/p/${id}/songs`, { songId: song })).data.id as string
const ids = async (id: string) => (await call('GET', `/p/${id}/songs`)).data.map((e: any) => e.id)

describe('playlists', () => {
  it('las entradas incluyen artista y album, y null si no hay', async () => {
    const id = await newPlaylist()
    const added = await call('POST', `/p/${id}/songs`, { songId })
    expect(added.data).toMatchObject({ artistName: 'Queen', albumTitle: 'Opera' })
    await add(id, bareSongId)
    const { data } = await call('GET', `/p/${id}/songs`)
    expect(data[0]).toMatchObject({ artistName: 'Queen', albumTitle: 'Opera', durationMs: 5 })
    expect(data[1]).toMatchObject({ artistName: null, albumTitle: null, audioFileId: null })
  })

  it('POST valida name y description', async () => {
    for (const body of [{}, null, { name: '   ' }, { name: 5 }, { name: 'a', description: 5 }]) {
      expect((await call('POST', '/p', body)).status, JSON.stringify(body)).toBe(400)
    }
    expect((await call('POST', '/p', { name: '  Mix  ', description: null })).data).toMatchObject({ name: 'Mix', description: null })
  })

  it('PATCH valida name y description', async () => {
    const id = await newPlaylist()
    for (const body of [{ name: '' }, { name: '  ' }, { name: null }, { name: 3 }, { description: {} }]) {
      expect((await call('PATCH', `/p/${id}`, body)).status, JSON.stringify(body)).toBe(400)
    }
    expect((await call('PATCH', `/p/${id}`, { name: ' New ' })).data.name).toBe('New')
    expect((await call('PATCH', `/p/${id}`, { description: 'd' })).data).toMatchObject({ name: 'New', description: 'd' })
    expect((await call('PATCH', '/p/nope', { name: 'x' })).status).toBe(404)
  })

  it('POST de cancion: 400 si no es string, 404 si no existe', async () => {
    const id = await newPlaylist()
    for (const body of [{}, null, { songId: 5 }, { songId: [songId] }]) {
      expect((await call('POST', `/p/${id}/songs`, body)).status, JSON.stringify(body)).toBe(400)
    }
    const res = await call('POST', `/p/${id}/songs`, { songId: 'nope' })
    expect(res.status).toBe(404)
    expect(res.statusText).toBe('Song not found')
  })

  it('DELETE no borra entradas de otra playlist', async () => {
    const a = await newPlaylist()
    const b = await newPlaylist()
    const entry = await add(a)
    expect((await call('DELETE', `/p/${b}/songs/${entry}`)).status).toBe(404)
    expect(await ids(a)).toEqual([entry])
    expect((await call('DELETE', `/p/${a}/songs/${entry}`)).status).toBe(200)
    expect(await ids(a)).toEqual([])
  })

  it('reordena y reasigna posiciones 0..n-1', async () => {
    const id = await newPlaylist()
    const [a, b, c] = [await add(id), await add(id), await add(id)]
    await call('DELETE', `/p/${id}/songs/${b}`)
    const d = await add(id)
    const res = await call('PATCH', `/p/${id}/songs`, { entryIds: [d, a, c] })
    expect(res.status).toBe(200)
    expect(res.data.map((e: any) => [e.id, e.position])).toEqual([[d, 0], [a, 1], [c, 2]])
    expect(await ids(id)).toEqual([d, a, c])
  })

  it('reordenar exige exactamente las entradas de la playlist', async () => {
    const id = await newPlaylist()
    const [a, b] = [await add(id), await add(id)]
    const foreign = await add(await newPlaylist())
    for (const entryIds of [[a], [a, b, foreign], [a, a], [a, a, b], [a, foreign], 'ab', undefined, [a, 2]]) {
      expect((await call('PATCH', `/p/${id}/songs`, { entryIds })).status, JSON.stringify(entryIds)).toBe(400)
    }
    expect((await call('PATCH', `/p/${id}/songs`, null)).status).toBe(400)
    expect(await ids(id)).toEqual([a, b])
    expect((await call('PATCH', '/p/nope/songs', { entryIds: [] })).status).toBe(404)
  })
})
