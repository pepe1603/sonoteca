import { createError, defineEventHandler, getRouterParam, readBody } from 'h3'
import { playlistRepository } from '../../repositories'
import { parseDescription, parseName } from '../../utils/playlist-input'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!
  const body = await readBody(event)

  const playlist = playlistRepository.updatePlaylist(id, {
    name: body?.name === undefined ? undefined : parseName(body.name),
    description: parseDescription(body?.description),
  })

  if (!playlist) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Playlist not found',
    })
  }

  return playlist
})
