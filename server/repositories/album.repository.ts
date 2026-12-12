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

function primaryArtist(name: string | null | undefined): string {
  const full = (name ?? '').trim().toLowerCase()
  return full.split(/[,;&]|\s(?:feat\b|ft\.|featuring\b)/)[0]!.trim() || full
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
  artistName?: string | null
  year?: number | null
}): AlbumRow {
  const artist = primaryArtist(data.artistName)
  const match = db.select({ ...getTableColumns(albums), artistName: artists.name })
    .from(albums)
    .leftJoin(artists, eq(albums.artistId, artists.id))
    .where(eq(albums.title, data.title))
    .all()
    .find((album) => primaryArtist(album.artistName) === artist)
  return match ?? createAlbum(data)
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
