import { defineEventHandler } from 'h3'
import { genreRepository } from '../repositories'

export default defineEventHandler(async () => {
  return genreRepository.listGenres()
})