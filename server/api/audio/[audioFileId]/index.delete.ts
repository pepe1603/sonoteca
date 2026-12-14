import { createError, defineEventHandler, getRouterParam, readBody } from 'h3'
import { deleteSongFiles } from '../../../services/delete-song'
import { isScanRunning } from '../../../utils/run-scan'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  if (typeof body?.fromDisk !== 'boolean') {
    throw createError({ statusCode: 400, statusMessage: 'fromDisk must be a boolean' })
  }
  if (isScanRunning()) throw createError({ statusCode: 409, statusMessage: 'Scan already running' })
  return deleteSongFiles(getRouterParam(event, 'audioFileId')!, body.fromDisk)
})
