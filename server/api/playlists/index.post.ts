import { playlistRepository } from '../../repositories'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { name, description } = body

  if (!name) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Name is required',
    })
  }

  return playlistRepository.createPlaylist({ name, description })
})