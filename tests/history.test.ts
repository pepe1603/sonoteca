import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp, createRouter, toWebHandler } from 'h3'
import { migrateTestDb } from './helpers'
import { albumRepository, artistRepository, audioFileRepository, songRepository } from '../server/repositories'
import list from '../server/api/history.get'
import add from '../server/api/history.post'
import { listenTick, newListen, type Listen } from '../app/utils/history'

const app = createApp()
app.use(createRouter().get('/h', list).post('/h', add))
const handle = toWebHandler(app)

async function call(method: string, path: string, body?: unknown) {
  const res = await handle(new Request(`http://x${path}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }))
  return { status: res.status, data: await res.json() as any }
}

let one = { songId: '', audioFileId: '' }
let two = { songId: '', audioFileId: '' }

function seed(title: string, artistId?: string, albumId?: string) {
  const songId = songRepository.createSong({ title, artistId, albumId }).id
  const audioFileId = audioFileRepository.createAudioFile({ songId, path: `/x/${title}.mp3`, filename: `${title}.mp3`, format: 'mp3', durationMs: 5, fileSize: 1 }).id
  return { songId, audioFileId }
}

beforeAll(() => {
  migrateTestDb()
  const artist = artistRepository.createArtist('Queen')
  const album = albumRepository.createAlbum({ title: 'Opera', artistId: artist.id })
  one = seed('One', artist.id, album.id)
  two = seed('Two')
})

afterEach(() => vi.useRealTimers())

const playAt = (time: number, body: unknown) => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(time)
  return call('POST', '/h', body)
}

describe('history API', () => {
  it('POST valida tipos y relaciones', async () => {
    for (const body of [{}, null, { songId: one.songId }, { ...one, songId: 5 }, { ...one, audioFileId: [one.audioFileId] }]) {
      expect((await call('POST', '/h', body)).status, JSON.stringify(body)).toBe(400)
    }
    for (const body of [{ ...one, songId: 'nope' }, { ...one, audioFileId: 'nope' }, { ...one, audioFileId: two.audioFileId }]) {
      expect((await call('POST', '/h', body)).status, JSON.stringify(body)).toBe(404)
    }
    expect((await call('GET', '/h')).data).toEqual([])
  })

  it('lista la mas reciente primero, una vez por cancion y con limit', async () => {
    const other = audioFileRepository.createAudioFile({ songId: one.songId, path: '/x/One.flac', filename: 'One.flac', format: 'flac', durationMs: 7, fileSize: 1 }).id
    await playAt(1000, one)
    await playAt(2000, two)
    await playAt(3000, { songId: one.songId, audioFileId: other })
    const { data } = await call('GET', '/h')
    expect(data).toEqual([
      { id: one.songId, title: 'One', artistName: 'Queen', albumTitle: 'Opera', audioFileId: other, durationMs: 7, format: 'flac' },
      { id: two.songId, title: 'Two', artistName: null, albumTitle: null, audioFileId: two.audioFileId, durationMs: 5, format: 'mp3' },
    ])
    expect((await call('GET', '/h?limit=1')).data.map((s: any) => s.id)).toEqual([one.songId])
    for (const q of ['0', '101', 'x', '1.5']) {
      expect((await call('GET', `/h?limit=${q}`)).status, q).toBe(400)
    }
  })

  it('sort=plays ordena por veces escuchada y devuelve el conteo', async () => {
    await playAt(4000, two)
    await playAt(5000, two)
    const { data } = await call('GET', '/h?sort=plays')
    expect(data.map((s: any) => [s.id, s.plays])).toEqual([[two.songId, 3], [one.songId, 2]])
    expect((await call('GET', '/h?sort=recent')).data[0]).not.toHaveProperty('plays')
    for (const q of ['x', '', 'plays&sort=recent']) {
      expect((await call('GET', `/h?sort=${q}`)).status, q).toBe(400)
    }
  })
})

function run(positions: (number | 'seek')[], durationMs: number) {
  let listen: Listen = newListen()
  let records = 0
  for (const p of positions) {
    if (p === 'seek') {
      listen = { ...listen, lastMs: null }
      continue
    }
    const tick = listenTick(listen, p, durationMs)
    listen = tick.listen
    if (tick.record) records++
  }
  return records
}

const span = (from: number, to: number) => Array.from({ length: (to - from) / 1000 + 1 }, (_, i) => from + i * 1000)

describe('listenTick', () => {
  it('registra una sola vez a los 30 s', () => {
    expect(run(span(0, 29000), 200000)).toBe(0)
    expect(run(span(0, 90000), 200000)).toBe(1)
  })
  it('en canciones cortas basta la mitad', () => {
    expect(run(span(0, 4000), 10000)).toBe(0)
    expect(run(span(0, 5000), 10000)).toBe(1)
  })
  it('sin duracion usa 30 s', () => {
    expect(run(span(0, 29000), 0)).toBe(0)
    expect(run(span(0, 30000), 0)).toBe(1)
  })
  it('los saltos no cuentan y el tiempo escuchado se acumula', () => {
    expect(run([0, 'seek', 150000, 'seek', 190000], 200000)).toBe(0)
    expect(run([...span(0, 20000), 'seek', ...span(100000, 109000)], 200000)).toBe(0)
    expect(run([...span(0, 20000), 'seek', ...span(100000, 110000)], 200000)).toBe(1)
  })
  it('restaurar una posicion no registra', () => {
    expect(run([0, 'seek', 120000], 200000)).toBe(0)
  })
})
