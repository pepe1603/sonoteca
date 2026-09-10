import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { playlists } from './playlists'
import { songs } from './songs'

export const playlistSongs = sqliteTable('playlist_songs', {
  id: text('id').primaryKey(),
  playlistId: text('playlist_id').notNull().references(() => playlists.id, {
    onDelete: 'cascade',
  }),
  songId: text('song_id').notNull().references(() => songs.id, {
    onDelete: 'cascade',
  }),
  position: integer('position').notNull(),
  addedAt: integer('added_at', { mode: 'timestamp_ms' }).notNull(),
})
