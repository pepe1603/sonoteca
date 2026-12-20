import { defineEventHandler } from 'h3'
import { favoriteRepository } from '../repositories'

export default defineEventHandler(() => favoriteRepository.listFavoriteSongs())
