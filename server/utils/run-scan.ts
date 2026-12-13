import { createError } from 'h3'
import { isAbsolute } from 'node:path'
import { libraryFolderRepository } from '../repositories'
import { scanFolder } from '../services/scanner'
import { resolveLibraryPath } from './library-path'

let running = false

export const isScanRunning = () => running

export const libraryRoots = () =>
  (process.env.LIBRARY_ROOTS ?? '').split(':').filter((r) => r && isAbsolute(r))

export async function runLibraryScan(path: string, name?: string) {
  const resolved = await resolveLibraryPath(path, libraryRoots())
  if (!resolved.ok) {
    throw createError({ statusCode: resolved.status, statusMessage: resolved.message })
  }
  if (running) throw createError({ statusCode: 409, statusMessage: 'Scan already running' })
  running = true
  try {
    const folder = libraryFolderRepository.registerFolder(resolved.path, name)
    const result = await scanFolder(resolved.path)
    return { folderId: folder.id, ...result }
  } catch {
    throw createError({ statusCode: 500, statusMessage: 'Scan failed' })
  } finally {
    running = false
  }
}
