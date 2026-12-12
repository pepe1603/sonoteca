import { createError, defineEventHandler, getRouterParam } from 'h3'
import { libraryFolderRepository } from '../../../repositories'
import { runLibraryScan } from '../../../utils/run-scan'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id') ?? ''
  const folder = libraryFolderRepository.listFolders().find((f) => f.id === id)
  if (!folder) throw createError({ statusCode: 404, statusMessage: 'Folder not found' })
  return runLibraryScan(folder.path)
})
