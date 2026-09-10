import { playbackRepository } from '../repositories'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { songId, audioFileId, positionMs, volume, isPlaying, shuffle, repeatMode } = body

  playbackRepository.upsertPlaybackState({
    songId,
    audioFileId,
    positionMs,
    volume,
    isPlaying,
    shuffle,
    repeatMode,
  })

  return { success: true }
})