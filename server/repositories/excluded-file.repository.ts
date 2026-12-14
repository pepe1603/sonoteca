import { eq } from 'drizzle-orm'
import { db } from '../database'
import { excludedFiles } from '../database/schema'

export function excludePaths(paths: string[]): void {
  const excludedAt = new Date()
  for (const path of paths) db.insert(excludedFiles).values({ path, excludedAt }).onConflictDoNothing().run()
}

export function isExcluded(path: string): boolean {
  return !!db.select().from(excludedFiles).where(eq(excludedFiles.path, path)).get()
}

export function countExcluded(): number {
  return db.select().from(excludedFiles).all().length
}

export function clearExcluded(): number {
  return db.delete(excludedFiles).run().changes
}
