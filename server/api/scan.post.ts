import { createError, defineEventHandler, readBody } from 'h3'
import { isAbsolute } from 'node:path'
import { libraryFolderRepository } from '../repositories'
import { scanFolder } from '../services/scanner'
import { resolveLibraryPath } from '../utils/library-path'

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => null)
  const path = body?.path
  const name = body?.name

  if (typeof path !== 'string' || !path || (name !== undefined && typeof name !== 'string')) {
    throw createError({ statusCode: 400, statusMessage: 'Path is required' })
  }

  const roots = (process.env.LIBRARY_ROOTS ?? '').split(':').filter((r) => r && isAbsolute(r))
  const resolved = await resolveLibraryPath(path, roots)
  if (!resolved.ok) {
    throw createError({ statusCode: resolved.status, statusMessage: resolved.message })
  }

  const folder = libraryFolderRepository.registerFolder(resolved.path, name)
  try {
    const result = await scanFolder(resolved.path)
    return { folderId: folder.id, ...result }
  } catch {
    throw createError({ statusCode: 500, statusMessage: 'Scan failed' })
  }
})
