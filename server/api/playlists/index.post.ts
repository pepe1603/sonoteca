import { defineEventHandler, readBody } from 'h3'
import { playlistRepository } from '../../repositories'
import { parseDescription, parseName } from '../../utils/playlist-input'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)

  return playlistRepository.createPlaylist({
    name: parseName(body?.name),
    description: parseDescription(body?.description),
  })
})
