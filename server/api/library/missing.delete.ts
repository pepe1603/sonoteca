import { createError, defineEventHandler, readBody } from 'h3'
import { removeMissing } from '../../services/missing'
import { isScanRunning } from '../../utils/run-scan'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const ids: unknown = body?.audioFileIds
  if (!Array.isArray(ids) || !ids.length || !ids.every((id): id is string => typeof id === 'string' && id !== '')) {
    throw createError({ statusCode: 400, statusMessage: 'audioFileIds must be a non-empty array of strings' })
  }
  if (isScanRunning()) throw createError({ statusCode: 409, statusMessage: 'Scan already running' })
  return removeMissing(ids)
})
