import { desc, eq, min } from 'drizzle-orm'
import { db } from '../database'
import { albums, artists, audioFiles, favoriteSongs, songs } from '../database/schema'
import type { RecentSongRow } from './history.repository'

export function addFavorite(songId: string): void {
  db.insert(favoriteSongs).values({ songId, addedAt: new Date() }).onConflictDoNothing().run()
}

export function removeFavorite(songId: string): void {
  db.delete(favoriteSongs).where(eq(favoriteSongs.songId, songId)).run()
}

export function listFavoriteSongs(): RecentSongRow[] {
  return db.select({
    id: songs.id,
    title: songs.title,
    artistName: artists.name,
    albumTitle: albums.title,
    audioFileId: audioFiles.id,
    durationMs: audioFiles.durationMs,
    format: audioFiles.format,
    path: min(audioFiles.path),
  })
    .from(favoriteSongs)
    .innerJoin(songs, eq(favoriteSongs.songId, songs.id))
    .innerJoin(audioFiles, eq(audioFiles.songId, songs.id))
    .leftJoin(artists, eq(songs.artistId, artists.id))
    .leftJoin(albums, eq(songs.albumId, albums.id))
    .groupBy(songs.id)
    .orderBy(desc(favoriteSongs.addedAt))
    .all()
    .map(({ path, ...song }) => song)
}
