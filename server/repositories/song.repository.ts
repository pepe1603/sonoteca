import { db } from '../database'
import { songs, songGenres, audioFiles, genres } from '../database/schema'
import { nanoid } from 'nanoid'
import { eq } from 'drizzle-orm'

export interface SongRow {
  id: string
  title: string
  sortTitle: string | null
  artistId: string | null
  albumId: string | null
  trackNumber: number | null
  discNumber: number | null
  year: number | null
  composer: string | null
  comment: string | null
  bpm: number | null
  isExplicit: boolean | null
  createdAt: Date
  updatedAt: Date
}

export function createSong(data: {
  title: string
  artistId?: string | null
  albumId?: string | null
  trackNumber?: number | null
  discNumber?: number | null
  year?: number | null
  composer?: string | null
  comment?: string | null
  bpm?: number | null
}): SongRow {
  const now = new Date()
  const song: SongRow = {
    id: nanoid(),
    title: data.title,
    sortTitle: null,
    artistId: data.artistId ?? null,
    albumId: data.albumId ?? null,
    trackNumber: data.trackNumber ?? null,
    discNumber: data.discNumber ?? null,
    year: data.year ?? null,
    composer: data.composer ?? null,
    comment: data.comment ?? null,
    bpm: data.bpm ?? null,
    isExplicit: null,
    createdAt: now,
    updatedAt: now,
  }
  db.insert(songs).values(song).run()
  return song
}

export function getSongById(id: string): SongRow | undefined {
  return db.select().from(songs).where(eq(songs.id, id)).get()
}

export function setSongGenres(songId: string, genreIds: string[]): void {
  for (const genreId of genreIds) {
    db.insert(songGenres).values({ songId, genreId }).run()
  }
}

export interface SongWithAudioRow {
  id: string
  title: string
  artistId: string | null
  albumId: string | null
  trackNumber: number | null
  discNumber: number | null
  year: number | null
  bpm: number | null
  composer: string | null
  comment: string | null
  genres: string[]
  audioFileId: string | null
  format: string | null
  durationMs: number | null
  fileSize: number | null
  checksum: string | null
  path: string | null
}

export function listSongsWithAudio(): SongWithAudioRow[] {
  const rows = db.select({
    id: songs.id,
    title: songs.title,
    artistId: songs.artistId,
    albumId: songs.albumId,
    trackNumber: songs.trackNumber,
    discNumber: songs.discNumber,
    year: songs.year,
    bpm: songs.bpm,
    composer: songs.composer,
    comment: songs.comment,
    audioFileId: audioFiles.id,
    format: audioFiles.format,
    durationMs: audioFiles.durationMs,
    fileSize: audioFiles.fileSize,
    checksum: audioFiles.checksum,
    path: audioFiles.path,
  })
    .from(songs)
    .leftJoin(audioFiles, eq(audioFiles.songId, songs.id))
    .all()

  const genreRows = db.select({
    songId: songGenres.songId,
    genre: genres.name,
  })
    .from(songGenres)
    .innerJoin(genres, eq(songGenres.genreId, genres.id))
    .all()

  const genresBySong = new Map<string, string[]>()
  for (const row of genreRows) {
    const list = genresBySong.get(row.songId) ?? []
    list.push(row.genre)
    genresBySong.set(row.songId, list)
  }

  return rows.map((row) => ({
    ...row,
    genres: genresBySong.get(row.id) ?? [],
  }))
}