import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { songs } from './songs'
import { audioFiles } from './audio-files'

export const playbackState = sqliteTable('playback_state', {
  id: text('id').primaryKey(),
  songId: text('song_id').references(() => songs.id, {
    onDelete: 'set null',
  }),
  audioFileId: text('audio_file_id').references(() => audioFiles.id, {
    onDelete: 'set null',
  }),
  positionMs: integer('position_ms').notNull().default(0),
  volume: integer('volume').notNull().default(100),
  isPlaying: integer('is_playing', { mode: 'boolean' }).notNull().default(false),
  shuffle: integer('shuffle', { mode: 'boolean' }).notNull().default(false),
  repeatMode: text('repeat_mode', { enum: ['off', 'one', 'all'] }).notNull().default('off'),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
})
