import { createError, defineEventHandler, getRouterParam } from 'h3'
import { favoriteRepository, songRepository } from '../../repositories'

export default defineEventHandler((event) => {
  const songId = getRouterParam(event, 'songId')
  if (!songId || !songRepository.getSongById(songId)) {
    throw createError({ statusCode: 404, statusMessage: 'Song not found' })
  }
  favoriteRepository.addFavorite(songId)
  return { success: true }
})
