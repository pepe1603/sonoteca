import { sqliteTable, text, primaryKey } from 'drizzle-orm/sqlite-core'
import { songs } from './songs'
import { genres } from './genres'

export const songGenres = sqliteTable('song_genres', {
  songId: text('song_id').notNull().references(() => songs.id, {
    onDelete: 'cascade',
  }),
  genreId: text('genre_id').notNull().references(() => genres.id, {
    onDelete: 'cascade',
  }),
}, (table) => [
  primaryKey({ columns: [table.songId, table.genreId] }),
])