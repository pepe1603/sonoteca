import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'

export const excludedFiles = sqliteTable('excluded_files', {
  path: text('path').primaryKey(),
  excludedAt: integer('excluded_at', { mode: 'timestamp_ms' }).notNull(),
})
