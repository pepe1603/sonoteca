import { createError, defineEventHandler, getRouterParam } from 'h3'
import { libraryFolderRepository } from '../../../repositories'

export default defineEventHandler((event) => {
  const id = getRouterParam(event, 'id')
  if (!id || !libraryFolderRepository.deleteFolder(id)) {
    throw createError({ statusCode: 404, statusMessage: 'Folder not found' })
  }
  return { success: true }
})
