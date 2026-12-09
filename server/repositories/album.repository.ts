import { db } from '../database'
import { albums, artists, songs } from '../database/schema'
import { nanoid } from 'nanoid'
import { count, countDistinct, eq, getTableColumns } from 'drizzle-orm'

export interface AlbumRow {
  id: string
  title: string
  sortTitle: string | null
  artistId: string | null
  year: number | null
  releaseDate: Date | null
  discCount: number | null
  trackCount: number | null
  artworkPath: string | null
  isCompilation: boolean
  createdAt: Date
  updatedAt: Date
}

export function getAlbumByTitle(title: string): AlbumRow | undefined {
  return db.select().from(albums).where(eq(albums.title, title)).get()
}

export function createAlbum(data: {
  title: string
  artistId?: string | null
  year?: number | null
}): AlbumRow {
  const now = new Date()
  const album: AlbumRow = {
    id: nanoid(),
    title: data.title,
    sortTitle: null,
    artistId: data.artistId ?? null,
    year: data.year ?? null,
    releaseDate: null,
    discCount: null,
    trackCount: null,
    artworkPath: null,
    isCompilation: false,
    createdAt: now,
    updatedAt: now,
  }
  db.insert(albums).values(album).run()
  return album
}

export function findOrCreateAlbum(data: {
  title: string
  artistId?: string | null
  year?: number | null
}): AlbumRow {
  return getAlbumByTitle(data.title) ?? createAlbum(data)
}

export interface AlbumListRow extends AlbumRow {
  artistName: string | null
  songCount: number
  hasArtwork: boolean
}

export function getAlbumById(id: string): AlbumRow | undefined {
  return db.select().from(albums).where(eq(albums.id, id)).get()
}

export function setArtworkPath(id: string, artworkPath: string): void {
  db.update(albums).set({ artworkPath, updatedAt: new Date() }).where(eq(albums.id, id)).run()
}

export function listAlbums(): AlbumListRow[] {
  return db.select({
    ...getTableColumns(albums),
    artistName: artists.name,
    songCount: count(songs.id),
  })
    .from(albums)
    .leftJoin(artists, eq(albums.artistId, artists.id))
    .leftJoin(songs, eq(songs.albumId, albums.id))
    .groupBy(albums.id)
    .orderBy(albums.title)
    .all()
    .map((row) => ({ ...row, hasArtwork: row.artworkPath !== null }))
}
