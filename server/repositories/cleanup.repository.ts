import { db } from '../database'
import { albums, artists, audioFiles, playbackState, playHistory, playlistSongs, songs } from '../database/schema'
import { eq } from 'drizzle-orm'

export interface LibraryFileRow {
  audioFileId: string
  songId: string
  title: string
  artistName: string | null
  path: string
}

export function listLibraryFiles(): LibraryFileRow[] {
  return db.select({
    audioFileId: audioFiles.id,
    songId: songs.id,
    title: songs.title,
    artistName: artists.name,
    path: audioFiles.path,
  })
    .from(audioFiles)
    .innerJoin(songs, eq(audioFiles.songId, songs.id))
    .leftJoin(artists, eq(songs.artistId, artists.id))
    .orderBy(songs.title, audioFiles.path)
    .all()
}

export function countPlaylistsWith(songIds: Set<string>): number {
  const rows = db.select({ playlistId: playlistSongs.playlistId, songId: playlistSongs.songId }).from(playlistSongs).all()
  return new Set(rows.filter((row) => songIds.has(row.songId)).map((row) => row.playlistId)).size
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export function pruneOrphans(tx: Tx, albumIds: Set<string>, artistIds: Set<string>) {
    for (const albumId of albumIds) {
      if (tx.select({ id: songs.id }).from(songs).where(eq(songs.albumId, albumId)).get()) continue
      const album = tx.select().from(albums).where(eq(albums.id, albumId)).get()
      if (album?.artistId) artistIds.add(album.artistId)
      tx.delete(albums).where(eq(albums.id, albumId)).run()
    }

    for (const artistId of artistIds) {
      if (tx.select({ id: songs.id }).from(songs).where(eq(songs.artistId, artistId)).get()) continue
      if (tx.select({ id: albums.id }).from(albums).where(eq(albums.artistId, artistId)).get()) continue
      tx.delete(artists).where(eq(artists.id, artistId)).run()
    }
}

export function removeAudioFiles(ids: string[]): { removedFiles: number, removedSongs: number } {
  return db.transaction((tx) => {
    const doomed = new Set(ids)
    const albumIds = new Set<string>()
    const artistIds = new Set<string>()
    let removedFiles = 0
    let removedSongs = 0

    for (const id of doomed) {
      const file = tx.select().from(audioFiles).where(eq(audioFiles.id, id)).get()
      if (!file) continue
      const others = tx.select().from(audioFiles).where(eq(audioFiles.songId, file.songId)).all()
        .filter((other) => other.id !== id)
      const next = others.find((other) => !doomed.has(other.id)) ?? others[0]
      if (next) {
        tx.update(playHistory).set({ audioFileId: next.id }).where(eq(playHistory.audioFileId, id)).run()
        tx.update(playbackState).set({ audioFileId: next.id }).where(eq(playbackState.audioFileId, id)).run()
      }
      tx.delete(audioFiles).where(eq(audioFiles.id, id)).run()
      removedFiles++
      if (next) continue

      const song = tx.select().from(songs).where(eq(songs.id, file.songId)).get()!
      if (song.albumId) albumIds.add(song.albumId)
      if (song.artistId) artistIds.add(song.artistId)
      tx.update(playbackState)
        .set({ songId: null, audioFileId: null, positionMs: 0, isPlaying: false })
        .where(eq(playbackState.songId, song.id))
        .run()
      tx.delete(songs).where(eq(songs.id, song.id)).run()
      removedSongs++
    }

    pruneOrphans(tx, albumIds, artistIds)

    return { removedFiles, removedSongs }
  })
}
