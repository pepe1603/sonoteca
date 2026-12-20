import { eq } from 'drizzle-orm'
import { db } from '../database'
import { albums, artists, audioFiles, songs } from '../database/schema'

export interface DuplicateFileRow {
  audioFileId: string
  songId: string
  title: string
  artistId: string | null
  artistName: string | null
  albumTitle: string | null
  path: string
  format: string
  bitrate: number | null
  fileSize: number
  durationMs: number
  checksum: string | null
}

export function listFilesWithSongs(): DuplicateFileRow[] {
  return db.select({
    audioFileId: audioFiles.id,
    songId: songs.id,
    title: songs.title,
    artistId: songs.artistId,
    artistName: artists.name,
    albumTitle: albums.title,
    path: audioFiles.path,
    format: audioFiles.format,
    bitrate: audioFiles.bitrate,
    fileSize: audioFiles.fileSize,
    durationMs: audioFiles.durationMs,
    checksum: audioFiles.checksum,
  })
    .from(audioFiles)
    .innerJoin(songs, eq(audioFiles.songId, songs.id))
    .leftJoin(artists, eq(songs.artistId, artists.id))
    .leftJoin(albums, eq(songs.albumId, albums.id))
    .orderBy(audioFiles.path)
    .all()
}
