import { artistRepository } from '../repositories'

export default defineEventHandler(async () => {
  return artistRepository.listArtists()
})