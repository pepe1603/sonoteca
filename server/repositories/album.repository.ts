import { db } from '../database'
import { albums } from '../database/schema'
import { nanoid } from 'nanoid'
import { eq } from 'drizzle-orm'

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

export function listAlbums(): AlbumRow[] {
  return db.select().from(albums).orderBy(albums.title).all()
}