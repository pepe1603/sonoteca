import { db } from '../database'
import { artists } from '../database/schema'
import { nanoid } from 'nanoid'
import { eq } from 'drizzle-orm'

export interface ArtistRow {
  id: string
  name: string
  sortName: string | null
  imagePath: string | null
  createdAt: Date
  updatedAt: Date
}

export function getArtistByName(name: string): ArtistRow | undefined {
  return db.select().from(artists).where(eq(artists.name, name)).get()
}

export function createArtist(name: string): ArtistRow {
  const now = new Date()
  const artist: ArtistRow = {
    id: nanoid(),
    name,
    sortName: null,
    imagePath: null,
    createdAt: now,
    updatedAt: now,
  }
  db.insert(artists).values(artist).run()
  return artist
}

export function findOrCreateArtist(name: string): ArtistRow {
  return getArtistByName(name) ?? createArtist(name)
}

export function listArtists(): ArtistRow[] {
  return db.select().from(artists).orderBy(artists.name).all()
}