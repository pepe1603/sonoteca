import { createError, defineEventHandler, readBody } from 'h3'
import { removeDuplicates } from '../../services/duplicates'
import { isScanRunning } from '../../utils/run-scan'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const ids: unknown = body?.audioFileIds
  if (!Array.isArray(ids) || !ids.length || !ids.every((id): id is string => typeof id === 'string' && id !== '')) {
    throw createError({ statusCode: 400, statusMessage: 'audioFileIds must be a non-empty array of strings' })
  }
  if (typeof body?.fromDisk !== 'boolean') {
    throw createError({ statusCode: 400, statusMessage: 'fromDisk must be a boolean' })
  }
  if (isScanRunning()) throw createError({ statusCode: 409, statusMessage: 'Scan already running' })
  return removeDuplicates([...new Set(ids)], body.fromDisk)
})
