import { beforeAll, describe, expect, it } from 'vitest'
import { createApp, createRouter, toWebHandler } from 'h3'
import { migrateTestDb } from './helpers'
import { db } from '../server/database'
import { playHistory } from '../server/database/schema'
import { audioFileRepository, historyRepository, songRepository } from '../server/repositories'
import add from '../server/api/history.post'
import finish from '../server/api/history/[id].patch'
import { eq } from 'drizzle-orm'

const app = createApp()
app.use(createRouter().post('/h', add).patch('/h/:id', finish))
const handle = toWebHandler(app)

async function call(method: string, path: string, body?: unknown) {
  const res = await handle(new Request(`http://x${path}`, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }))
  return { status: res.status, data: await res.json() as any }
}

let play = { songId: '', audioFileId: '' }
const row = (id: string) => db.select().from(playHistory).where(eq(playHistory.id, id)).get()!

beforeAll(() => {
  migrateTestDb()
  const songId = songRepository.createSong({ title: 'One' }).id
  play = { songId, audioFileId: audioFileRepository.createAudioFile({ songId, path: '/x/o.mp3', filename: 'o.mp3', format: 'mp3', durationMs: 5, fileSize: 1 }).id }
})

describe('PATCH /api/history/:id', () => {
  it('POST devuelve el id de la escucha', async () => {
    const { data } = await call('POST', '/h', play)
    expect(data.success).toBe(true)
    expect(row(data.id).durationPlayedMs).toBe(0)
  })

  it('guarda lo escuchado y si llego al final', async () => {
    const { id } = (await call('POST', '/h', play)).data
    expect((await call('PATCH', `/h/${id}`, { durationPlayedMs: 41250.7, completed: false })).data).toEqual({ success: true })
    expect(row(id)).toMatchObject({ durationPlayedMs: 41251, completedAt: null })
    await call('PATCH', `/h/${id}`, { durationPlayedMs: 180000, completed: true })
    expect(row(id).durationPlayedMs).toBe(180000)
    expect(row(id).completedAt).toBeInstanceOf(Date)
  })

  it('404 si no existe y 400 si el cuerpo es invalido', async () => {
    expect((await call('PATCH', '/h/nope', { durationPlayedMs: 1, completed: false })).status).toBe(404)
    const { id } = (await call('POST', '/h', play)).data
    for (const body of [null, {}, { durationPlayedMs: -1, completed: false }, { durationPlayedMs: 'x', completed: false }, { durationPlayedMs: 1 }, { durationPlayedMs: 1, completed: 'si' }, { durationPlayedMs: 86_400_001, completed: false }]) {
      expect((await call('PATCH', `/h/${id}`, body)).status, JSON.stringify(body)).toBe(400)
    }
    expect(row(id).durationPlayedMs).toBe(0)
  })

  it('el repositorio informa si la fila existe', () => {
    expect(historyRepository.finishPlay('nope', 1, false)).toBe(false)
  })
})
