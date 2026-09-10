import { db } from '../../database'
import { playbackState } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { songId, audioFileId, positionMs, volume, isPlaying, shuffle, repeatMode } = body

  const existingState = db.select()
    .from(playbackState)
    .where((playbackState) => playbackState.id === 'default')
    .get()

  if (existingState) {
    db.update(playbackState)
      .set({
        songId: songId ?? existingState.songId,
        audioFileId: audioFileId ?? existingState.audioFileId,
        positionMs: positionMs ?? existingState.positionMs,
        volume: volume ?? existingState.volume,
        isPlaying: isPlaying ?? existingState.isPlaying,
        shuffle: shuffle ?? existingState.shuffle,
        repeatMode: repeatMode ?? existingState.repeatMode,
        updatedAt: new Date(),
      })
      .where((playbackState) => playbackState.id === 'default')
      .run()
  } else {
    db.insert(playbackState).values({
      id: 'default',
      songId,
      audioFileId,
      positionMs: positionMs || 0,
      volume: volume || 100,
      isPlaying: isPlaying || false,
      shuffle: shuffle || false,
      repeatMode: repeatMode || 'off',
      updatedAt: new Date(),
    }).run()
  }

  return { success: true }
})
