import { genreRepository } from '../repositories'

export default defineEventHandler(async () => {
  return genreRepository.listGenres()
})