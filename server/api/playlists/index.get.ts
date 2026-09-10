import { playlistRepository } from '../../repositories'

export default defineEventHandler(async () => {
  return playlistRepository.listPlaylists()
})