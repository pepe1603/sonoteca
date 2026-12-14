import { createError, defineEventHandler, getQuery } from 'h3'
import { historyRepository } from '../repositories'
import { intParam } from '../utils/int-param'

export default defineEventHandler((event) => {
  const { sort = 'recent', limit } = getQuery(event)
  if (sort !== 'recent' && sort !== 'plays') throw createError({ statusCode: 400, statusMessage: 'Invalid sort' })
  const max = intParam(limit, 'limit', 1, 100) ?? 50
  return sort === 'plays' ? historyRepository.listMostPlayedSongs(max) : historyRepository.listRecentSongs(max)
})
