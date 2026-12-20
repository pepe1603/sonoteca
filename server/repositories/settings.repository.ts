import { eq } from 'drizzle-orm'
import { db } from '../database'
import { settings } from '../database/schema'

export function getSetting(key: string): string | undefined {
  return db.select().from(settings).where(eq(settings.key, key)).get()?.value
}

export function setSetting(key: string, value: string): void {
  db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } }).run()
}

export function deleteSetting(key: string): void {
  db.delete(settings).where(eq(settings.key, key)).run()
}
