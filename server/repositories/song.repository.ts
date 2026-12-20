import { db } from '../database'
import { songs, songGenres, audioFiles, genres, artists, albums } from '../database/schema'
import { nanoid } from 'nanoid'
import { and, eq, inArray, or, sql } from 'drizzle-orm'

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

export function setSongTitle(songId: string, title: string): void {
  db.update(songs).set({ title, updatedAt: new Date() }).where(eq(songs.id, songId)).run()
}

export function updateSong(songId: string, data: { title?: string, artistId?: string | null, albumId?: string | null, trackNumber?: number | null }): void {
  db.update(songs).set({ ...data, updatedAt: new Date() }).where(eq(songs.id, songId)).run()
}

export function setSongAlbum(songId: string, albumId: string): void {
  db.update(songs).set({ albumId, updatedAt: new Date() }).where(eq(songs.id, songId)).run()
}

export function setSongGenres(songId: string, genreIds: string[]): void {
  for (const genreId of genreIds) {
    db.insert(songGenres).values({ songId, genreId }).onConflictDoNothing().run()
  }
}

export interface SongWithAudioRow {
  id: string
  title: string
  artistId: string | null
  artistName: string | null
  albumId: string | null
  albumTitle: string | null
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

export interface ListSongsOptions {
  q?: string
  audioFileId?: string
  albumId?: string
  artistId?: string
  genreId?: string
  limit?: number
  offset?: number
}

export function listSongsWithAudio(options: ListSongsOptions = {}): SongWithAudioRow[] {
  const pattern = options.q ? `%${options.q.toLowerCase().replace(/[\\%_]/g, '\\$&')}%` : null
  const like = (column: typeof songs.title | typeof artists.name | typeof albums.title) =>
    sql`lower(${column}) like ${pattern} escape '\\'`

  const notRepeatedCopy = sql`(${audioFiles.path} is null or ${audioFiles.path} in (select min(path) from ${audioFiles} group by song_id, coalesce(checksum, id)))`

  const rows = db.select({
    id: songs.id,
    title: songs.title,
    artistId: songs.artistId,
    artistName: artists.name,
    albumId: songs.albumId,
    albumTitle: albums.title,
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
    .leftJoin(artists, eq(songs.artistId, artists.id))
    .leftJoin(albums, eq(songs.albumId, albums.id))
    .where(and(
      pattern ? or(like(songs.title), like(artists.name), like(albums.title)) : undefined,
      options.audioFileId ? eq(audioFiles.id, options.audioFileId) : notRepeatedCopy,
      options.albumId ? eq(songs.albumId, options.albumId) : undefined,
      options.artistId ? eq(songs.artistId, options.artistId) : undefined,
      options.genreId
        ? inArray(songs.id, db.select({ id: songGenres.songId }).from(songGenres).where(eq(songGenres.genreId, options.genreId)))
        : undefined,
    ))
    .orderBy(songs.title, songs.id, audioFiles.id)
    .limit(options.limit ?? -1)
    .offset(options.offset ?? 0)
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