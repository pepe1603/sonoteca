import { db } from '../database'
import { albums, artists, audioFiles, playHistory, songs } from '../database/schema'
import { nanoid } from 'nanoid'
import { desc, eq, max } from 'drizzle-orm'

export interface RecentSongRow {
  id: string
  title: string
  artistName: string | null
  albumTitle: string | null
  audioFileId: string
  durationMs: number
  format: string
}

export function addPlay(songId: string, audioFileId: string): void {
  db.insert(playHistory).values({ id: nanoid(), songId, audioFileId, startedAt: new Date() }).run()
}

export function listRecentSongs(limit: number): RecentSongRow[] {
  return db.select({
    id: songs.id,
    title: songs.title,
    artistName: artists.name,
    albumTitle: albums.title,
    audioFileId: audioFiles.id,
    durationMs: audioFiles.durationMs,
    format: audioFiles.format,
    playedAt: max(playHistory.startedAt),
  })
    .from(playHistory)
    .innerJoin(songs, eq(playHistory.songId, songs.id))
    .innerJoin(audioFiles, eq(playHistory.audioFileId, audioFiles.id))
    .leftJoin(artists, eq(songs.artistId, artists.id))
    .leftJoin(albums, eq(songs.albumId, albums.id))
    .groupBy(songs.id)
    .orderBy(desc(max(playHistory.startedAt)))
    .limit(limit)
    .all()
    .map(({ playedAt, ...song }) => song)
}
