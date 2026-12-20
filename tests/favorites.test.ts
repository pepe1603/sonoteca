import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp, createRouter, toWebHandler } from 'h3'
import { eq } from 'drizzle-orm'
import { migrateTestDb } from './helpers'
import { db } from '../server/database'
import { songs } from '../server/database/schema'
import { artistRepository, audioFileRepository, songRepository } from '../server/repositories'
import list from '../server/api/favorites.get'
import put from '../server/api/favorites/[songId].put'
import del from '../server/api/favorites/[songId].delete'

const app = createApp()
app.use(createRouter().get('/f', list).put('/f/:songId', put).delete('/f/:songId', del))
const handle = toWebHandler(app)

async function call(method: string, path: string) {
  const res = await handle(new Request(`http://x${path}`, { method }))
  return { status: res.status, data: await res.json() as any }
}

const ids: string[] = []
const at = (ms: number) => vi.setSystemTime(new Date(2026, 0, 1).getTime() + ms)
afterEach(() => vi.useRealTimers())
beforeAll(() => {
  migrateTestDb()
  const artist = artistRepository.createArtist('Queen')
  for (const title of ['One', 'Two', 'Three']) {
    const id = songRepository.createSong({ title, artistId: artist.id }).id
    audioFileRepository.createAudioFile({ songId: id, path: `/x/${title}.mp3`, filename: `${title}.mp3`, format: 'mp3', durationMs: 5, fileSize: 1 })
    ids.push(id)
  }
})

describe('favoritos', () => {
  it('empieza vacio', async () => {
    expect(await call('GET', '/f')).toEqual({ status: 200, data: [] })
  })

  it('marca, ordena por la ultima marcada y repetir no duplica', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    at(1000)
    expect((await call('PUT', `/f/${ids[0]}`)).status).toBe(200)
    at(2000)
    await call('PUT', `/f/${ids[1]}`)
    at(3000)
    await call('PUT', `/f/${ids[0]}`)
    const { data } = await call('GET', '/f')
    expect(data.map((s: any) => s.title)).toEqual(['Two', 'One'])
    expect(data[0]).toMatchObject({ id: ids[1], artistName: 'Queen', format: 'mp3', durationMs: 5 })
    expect(data[0].audioFileId).toBeTruthy()
  })

  it('desmarca y repetir no falla', async () => {
    expect((await call('DELETE', `/f/${ids[1]}`)).status).toBe(200)
    expect((await call('DELETE', `/f/${ids[1]}`)).status).toBe(200)
    expect((await call('GET', '/f')).data.map((s: any) => s.title)).toEqual(['One'])
  })

  it('404 si la cancion no existe', async () => {
    expect((await call('PUT', '/f/nope')).status).toBe(404)
  })

  it('desaparece al borrar la cancion', async () => {
    db.delete(songs).where(eq(songs.id, ids[0]!)).run()
    expect((await call('GET', '/f')).data).toEqual([])
  })
})
