import { db } from '../../database'
import { libraryFolders } from '../../database/schema'
import { scanFolder } from '../../services/scanner'
import { nanoid } from 'nanoid'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { path, name } = body

  if (!path) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Path is required',
    })
  }

  const existingFolder = db.select()
    .from(libraryFolders)
    .where((libraryFolders) => libraryFolders.path === path)
    .get()

  let folderId: string
  if (existingFolder) {
    folderId = existingFolder.id
    db.update(libraryFolders)
      .set({ lastScannedAt: new Date(), updatedAt: new Date() })
      .where((libraryFolders) => libraryFolders.id === folderId)
      .run()
  } else {
    folderId = nanoid()
    db.insert(libraryFolders).values({
      id: folderId,
      path,
      name: name || path,
      lastScannedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    }).run()
  }

  const result = await scanFolder(path)

  return {
    folderId,
    ...result,
  }
})
