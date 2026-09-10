import { sqliteTable, text, integer, uniqueIndex } from 'drizzle-orm/sqlite-core'

export const genres = sqliteTable('genres', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  normalizedName: text('normalized_name').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
}, (table) => [
  uniqueIndex('genres_normalized_name_unique').on(table.normalizedName),
])