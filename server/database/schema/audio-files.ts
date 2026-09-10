import { sqliteTable, text, integer, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { songs } from './songs'

export const audioFiles = sqliteTable('audio_files', {
  id: text('id').primaryKey(),
  songId: text('song_id').notNull().references(() => songs.id, {
    onDelete: 'cascade',
  }),
  path: text('path').notNull(),
  filename: text('filename').notNull(),
  format: text('format', { enum: ['flac', 'mp3', 'm4a'] }).notNull(),
  mimeType: text('mime_type'),
  codec: text('codec'),
  durationMs: integer('duration_ms').notNull(),
  bitrate: integer('bitrate'),
  sampleRate: integer('sample_rate'),
  bitDepth: integer('bit_depth'),
  channels: integer('channels'),
  fileSize: integer('file_size').notNull(),
  checksum: text('checksum'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
}, (table) => [
  uniqueIndex('audio_files_path_unique').on(table.path),
])
