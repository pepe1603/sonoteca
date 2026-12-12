import { defineEventHandler, getQuery } from 'h3'
import { historyRepository } from '../repositories'
import { intParam } from '../utils/int-param'

export default defineEventHandler((event) => {
  const limit = intParam(getQuery(event).limit, 'limit', 1, 100)
  return historyRepository.listRecentSongs(limit ?? 50)
})
