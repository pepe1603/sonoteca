import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'

export const artists = sqliteTable('artists', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  sortName: text('sort_name'),
  imagePath: text('image_path'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
})
