import { songRepository } from '../repositories'

export default defineEventHandler(async () => {
  return songRepository.listSongsWithAudio()
})