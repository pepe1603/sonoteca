import { count, sql } from 'drizzle-orm'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import { db } from '../database'
import { artists, albums, songs, audioFiles, genres, playlists, libraryFolders } from '../database/schema'

function countRows(table: SQLiteTable): number {
  return db.select({ n: count() }).from(table).get().n
}

export default defineEventHandler(() => {
  const row = db.get(sql<{ ok: number }>`SELECT 1 AS ok`)

  return {
    status: row.ok === 1 ? 'ok' : 'error',
    uptimeMs: Math.round(process.uptime() * 1000),
    timestamp: new Date().toISOString(),
    counts: {
      artists: countRows(artists),
      albums: countRows(albums),
      songs: countRows(songs),
      audioFiles: countRows(audioFiles),
      genres: countRows(genres),
      playlists: countRows(playlists),
      libraryFolders: countRows(libraryFolders),
    },
  }
})