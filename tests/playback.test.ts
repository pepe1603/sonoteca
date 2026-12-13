import { beforeAll, describe, expect, it } from 'vitest'
import { createApp, createRouter, toWebHandler } from 'h3'
import { migrateTestDb } from './helpers'
import { audioFileRepository, playbackRepository, songRepository } from '../server/repositories'
import save from '../server/api/playback.post'

const handle = toWebHandler(createApp().use(createRouter().post('/p', save)))
const post = async (body: unknown) => (await handle(new Request('http://x/p', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
}))).status

let ids = { songId: '', audioFileId: '' }

beforeAll(() => {
  migrateTestDb()
  const songId = songRepository.createSong({ title: 'One' }).id
  const audioFileId = audioFileRepository.createAudioFile({ songId, path: '/x/one.mp3', filename: 'one.mp3', format: 'mp3', durationMs: 5, fileSize: 1 }).id
  ids = { songId, audioFileId }
})

describe('POST /api/playback', () => {
  it('rechaza tipos invalidos e ids inexistentes sin guardar', async () => {
    for (const body of [null, 'x', { positionMs: -1 }, { volume: 101 }, { shuffle: 'si' }, { repeatMode: 'two' }, { songId: 5 }]) {
      expect(await post(body), JSON.stringify(body)).toBe(400)
    }
    expect(await post({ ...ids, songId: 'nope' })).toBe(404)
    expect(await post({ ...ids, audioFileId: 'nope' })).toBe(404)
    expect(playbackRepository.getPlaybackState()).toBeUndefined()
  })

  it('guarda el estado que envia la UI', async () => {
    const state = { ...ids, positionMs: 1200, volume: 80, isPlaying: true, shuffle: true, repeatMode: 'all' }
    expect(await post(state)).toBe(200)
    expect(playbackRepository.getPlaybackState()).toMatchObject(state)
  })
})
