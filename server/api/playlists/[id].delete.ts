import { createError, defineEventHandler, getRouterParam } from 'h3'
import { playlistRepository } from '../../repositories'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!
  const deleted = playlistRepository.deletePlaylist(id)

  if (!deleted) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Playlist not found',
    })
  }

  return { success: true }
})