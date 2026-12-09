import { defineEventHandler } from 'h3'
import { artistRepository } from '../repositories'

export default defineEventHandler(async () => {
  return artistRepository.listArtists()
})