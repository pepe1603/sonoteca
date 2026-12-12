import { createError, defineEventHandler, getRouterParam } from 'h3'
import { playlistRepository } from '../../../../repositories'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!
  const playlist = playlistRepository.getPlaylistById(id)

  if (!playlist) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Playlist not found',
    })
  }

  return playlistRepository.listPlaylistSongs(id)
})