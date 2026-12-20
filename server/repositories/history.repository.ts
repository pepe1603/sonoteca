import { db } from '../database'
import { albums, artists, audioFiles, playHistory, songs } from '../database/schema'
import { nanoid } from 'nanoid'
import { count, desc, eq, max } from 'drizzle-orm'

export interface RecentSongRow {
  id: string
  title: string
  artistName: string | null
  albumTitle: string | null
  audioFileId: string
  durationMs: number
  format: string
}

export function addPlay(songId: string, audioFileId: string): string {
  const id = nanoid()
  db.insert(playHistory).values({ id, songId, audioFileId, startedAt: new Date() }).run()
  return id
}

export function finishPlay(id: string, durationPlayedMs: number, completed: boolean): boolean {
  const result = db.update(playHistory)
    .set({ durationPlayedMs, completedAt: completed ? new Date() : null })
    .where(eq(playHistory.id, id))
    .run()
  return result.changes > 0
}

function playedSongs(limit: number, order: 'recent' | 'plays') {
  return db.select({
    id: songs.id,
    title: songs.title,
    artistName: artists.name,
    albumTitle: albums.title,
    audioFileId: audioFiles.id,
    durationMs: audioFiles.durationMs,
    format: audioFiles.format,
    playedAt: max(playHistory.startedAt),
    plays: count(),
  })
    .from(playHistory)
    .innerJoin(songs, eq(playHistory.songId, songs.id))
    .innerJoin(audioFiles, eq(playHistory.audioFileId, audioFiles.id))
    .leftJoin(artists, eq(songs.artistId, artists.id))
    .leftJoin(albums, eq(songs.albumId, albums.id))
    .groupBy(songs.id)
    .orderBy(...(order === 'plays' ? [desc(count())] : []), desc(max(playHistory.startedAt)))
    .limit(limit)
    .all()
}

export function listRecentSongs(limit: number): RecentSongRow[] {
  return playedSongs(limit, 'recent').map(({ playedAt, plays, ...song }) => song)
}

export function listMostPlayedSongs(limit: number): (RecentSongRow & { plays: number })[] {
  return playedSongs(limit, 'plays').map(({ playedAt, ...song }) => song)
}
