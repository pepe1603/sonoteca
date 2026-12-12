import { db } from '../database'
import { libraryFolders } from '../database/schema'
import { nanoid } from 'nanoid'
import { eq } from 'drizzle-orm'

export interface LibraryFolderRow {
  id: string
  path: string
  name: string | null
  enabled: boolean
  lastScannedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export function findFolderByPath(path: string): LibraryFolderRow | undefined {
  return db.select().from(libraryFolders).where(eq(libraryFolders.path, path)).get()
}

export function registerFolder(path: string, name?: string): LibraryFolderRow {
  const now = new Date()
  const existing = findFolderByPath(path)
  if (existing) {
    db.update(libraryFolders)
      .set({ lastScannedAt: now, updatedAt: now })
      .where(eq(libraryFolders.id, existing.id))
      .run()
    return { ...existing, lastScannedAt: now, updatedAt: now }
  }
  const folder: LibraryFolderRow = {
    id: nanoid(),
    path,
    name: name ?? path,
    enabled: true,
    lastScannedAt: now,
    createdAt: now,
    updatedAt: now,
  }
  db.insert(libraryFolders).values(folder).run()
  return folder
}

export function deleteFolder(id: string): boolean {
  return db.delete(libraryFolders).where(eq(libraryFolders.id, id)).run().changes > 0
}

export function listFolders(): LibraryFolderRow[] {
  return db.select().from(libraryFolders).all()
}