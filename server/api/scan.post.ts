import { libraryFolderRepository } from '../repositories'
import { scanFolder } from '../services/scanner'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { path, name } = body

  if (!path) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Path is required',
    })
  }

  const folder = libraryFolderRepository.registerFolder(path, name)
  const result = await scanFolder(path)

  return {
    folderId: folder.id,
    ...result,
  }
})