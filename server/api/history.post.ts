import { createError, defineEventHandler, readBody } from 'h3'
import { audioFileRepository, historyRepository, songRepository } from '../repositories'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const songId: unknown = body?.songId
  const audioFileId: unknown = body?.audioFileId

  if (typeof songId !== 'string' || !songId || typeof audioFileId !== 'string' || !audioFileId) {
    throw createError({ statusCode: 400, statusMessage: 'songId and audioFileId are required' })
  }

  if (!songRepository.getSongById(songId)) {
    throw createError({ statusCode: 404, statusMessage: 'Song not found' })
  }

  if (audioFileRepository.getAudioFileById(audioFileId)?.songId !== songId) {
    throw createError({ statusCode: 404, statusMessage: 'Audio file not found' })
  }

  return { success: true, id: historyRepository.addPlay(songId, audioFileId) }
})
