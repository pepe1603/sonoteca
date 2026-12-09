import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { createApp, createRouter, toWebHandler } from 'h3'
import type { EventHandler } from 'h3'
import { db } from '../server/database'

export function migrateTestDb() {
  migrate(db, { migrationsFolder: './server/database/migrations' })
}

export function webHandlerFor(route: string, handler: EventHandler) {
  const app = createApp()
  app.use(createRouter().get(route, handler))
  return toWebHandler(app)
}
