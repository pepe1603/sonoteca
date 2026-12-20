import { defineEventHandler, getRouterParam } from 'h3'
import { favoriteRepository } from '../../repositories'

export default defineEventHandler((event) => {
  favoriteRepository.removeFavorite(getRouterParam(event, 'songId') ?? '')
  return { success: true }
})
