import { count, sql } from 'drizzle-orm'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import { db } from '../database'
import { artists, albums, songs, audioFiles, genres, playlists, libraryFolders } from '../database/schema'

function countRows(table: SQLiteTable): number {
  return db.select({ n: count() }).from(table).get().n
}

export function ping(): boolean {
  return db.get<{ ok: number }>(sql`SELECT 1 AS ok`).ok === 1
}

export function counts() {
  return {
    artists: countRows(artists),
    albums: countRows(albums),
    songs: countRows(songs),
    audioFiles: countRows(audioFiles),
    genres: countRows(genres),
    playlists: countRows(playlists),
    libraryFolders: countRows(libraryFolders),
  }
}
