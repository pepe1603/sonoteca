import { createError, defineEventHandler, getRouterParam, readBody } from 'h3'
import { playlistRepository } from '../../../../repositories'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!
  const body = await readBody(event)
  const entryIds: unknown = body?.entryIds

  if (!playlistRepository.getPlaylistById(id)) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Playlist not found',
    })
  }

  if (
    !Array.isArray(entryIds)
    || !entryIds.every((entryId): entryId is string => typeof entryId === 'string')
    || !playlistRepository.reorderPlaylistEntries(id, entryIds)
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'entryIds must list every playlist entry exactly once',
    })
  }

  return playlistRepository.listPlaylistSongs(id)
})
