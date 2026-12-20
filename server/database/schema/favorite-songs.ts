import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { songs } from './songs'

export const favoriteSongs = sqliteTable('favorite_songs', {
  songId: text('song_id').primaryKey().references(() => songs.id, { onDelete: 'cascade' }),
  addedAt: integer('added_at', { mode: 'timestamp_ms' }).notNull(),
})
