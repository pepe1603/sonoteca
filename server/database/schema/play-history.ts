import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { songs } from './songs'
import { audioFiles } from './audio-files'

export const playHistory = sqliteTable('play_history', {
  id: text('id').primaryKey(),
  songId: text('song_id').notNull().references(() => songs.id, {
    onDelete: 'cascade',
  }),
  audioFileId: text('audio_file_id').references(() => audioFiles.id, {
    onDelete: 'set null',
  }),
  startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
  completedAt: integer('completed_at', { mode: 'timestamp_ms' }),
  durationPlayedMs: integer('duration_played_ms').notNull().default(0),
})
