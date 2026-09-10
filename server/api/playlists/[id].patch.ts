import { playlistRepository } from '../../repositories'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!
  const body = await readBody(event)
  const { name, description } = body

  const playlist = playlistRepository.updatePlaylist(id, {
    name,
    description,
  })

  if (!playlist) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Playlist not found',
    })
  }

  return playlist
})