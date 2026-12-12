import { defineEventHandler } from 'h3'
import { playlistRepository } from '../../repositories'

export default defineEventHandler(async () => {
  return playlistRepository.listPlaylists()
})