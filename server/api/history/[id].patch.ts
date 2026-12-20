import { createError, defineEventHandler, getRouterParam, readBody } from 'h3'
import { historyRepository } from '../../repositories'

const MAX_MS = 86_400_000

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => null)
  const ms: unknown = body?.durationPlayedMs
  const completed: unknown = body?.completed

  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0 || ms > MAX_MS || typeof completed !== 'boolean') {
    throw createError({ statusCode: 400, statusMessage: 'durationPlayedMs (0-86400000) and completed (boolean) are required' })
  }

  if (!historyRepository.finishPlay(getRouterParam(event, 'id')!, Math.round(ms), completed)) {
    throw createError({ statusCode: 404, statusMessage: 'Play not found' })
  }
  return { success: true }
})
