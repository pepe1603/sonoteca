import { sqliteTable, text, integer, uniqueIndex } from 'drizzle-orm/sqlite-core'

export const libraryFolders = sqliteTable('library_folders', {
  id: text('id').primaryKey(),
  path: text('path').notNull(),
  name: text('name'),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  lastScannedAt: integer('last_scanned_at', { mode: 'timestamp_ms' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
}, (table) => [
  uniqueIndex('library_folders_path_unique').on(table.path),
])
