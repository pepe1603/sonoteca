import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { albums } from './albums'

export const songs = sqliteTable('songs', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  sortTitle: text('sort_title'),
  artistId: text('artist_id'),
  albumId: text('album_id').references(() => albums.id, {
    onDelete: 'set null',
  }),
  trackNumber: integer('track_number'),
  discNumber: integer('disc_number'),
  year: integer('year'),
  genre: text('genre'),
  composer: text('composer'),
  comment: text('comment'),
  bpm: integer('bpm'),
  isExplicit: integer('is_explicit', { mode: 'boolean' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
})
