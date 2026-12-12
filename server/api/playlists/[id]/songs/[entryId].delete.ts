import { createError, defineEventHandler, getRouterParam } from 'h3'
import { playlistRepository } from '../../../../repositories'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!
  const entryId = getRouterParam(event, 'entryId')!
  const removed = playlistRepository.removePlaylistEntry(id, entryId)

  if (!removed) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Playlist entry not found',
    })
  }

  return { success: true }
})