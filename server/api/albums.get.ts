import { albumRepository } from '../repositories'

export default defineEventHandler(async () => {
  return albumRepository.listAlbums()
})