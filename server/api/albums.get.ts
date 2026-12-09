import { defineEventHandler } from 'h3'
import { albumRepository } from '../repositories'

export default defineEventHandler(async () => {
  return albumRepository.listAlbums()
})