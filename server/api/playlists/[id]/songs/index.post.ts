import { playlistRepository } from '../../../../repositories'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!
  const body = await readBody(event)
  const { songId } = body

  if (!songId) {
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

  const entry = playlistRepository.addSongToPlaylist(id, songId)
  if (!entry) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Song not found',
    })
  }

  return entry
})