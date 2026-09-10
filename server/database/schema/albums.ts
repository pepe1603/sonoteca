import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { artists } from './artists'

export const albums = sqliteTable('albums', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  sortTitle: text('sort_title'),
  artistId: text('artist_id').references(() => artists.id, {
    onDelete: 'set null',
  }),
  year: integer('year'),
  releaseDate: integer('release_date', { mode: 'timestamp_ms' }),
  discCount: integer('disc_count'),
  trackCount: integer('track_count'),
  artworkPath: text('artwork_path'),
  isCompilation: integer('is_compilation', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
})
