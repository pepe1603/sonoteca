import { createError, defineEventHandler, readBody } from 'h3'
import { runLibraryScan } from '../utils/run-scan'

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => null)
  const path = body?.path
  const name = body?.name

  if (typeof path !== 'string' || !path || (name !== undefined && typeof name !== 'string')) {
    throw createError({ statusCode: 400, statusMessage: 'Path is required' })
  }

  return runLibraryScan(path, name)
})
