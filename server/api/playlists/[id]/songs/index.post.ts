import { createError, defineEventHandler, getRouterParam, readBody } from 'h3'
import { playlistRepository, songRepository } from '../../../../repositories'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!
  const body = await readBody(event)
  const songId: unknown = body?.songId

  if (typeof songId !== 'string' || !songId) {
    throw createError({
      statusCode: 400,
      statusMessage: 'songId is required',
    })
  }

  const playlist = playlistRepository.getPlaylistById(id)
  if (!playlist) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Playlist not found',
    })
  }

  if (!songRepository.getSongById(songId)) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Song not found',
    })
  }

  return playlistRepository.addSongToPlaylist(id, songId)
})