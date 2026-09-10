import { playlistRepository } from '../../../../repositories'

export default defineEventHandler(async (event) => {
  const entryId = getRouterParam(event, 'entryId')!
  const removed = playlistRepository.removePlaylistEntry(entryId)

  if (!removed) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Playlist entry not found',
    })
  }

  return { success: true }
})