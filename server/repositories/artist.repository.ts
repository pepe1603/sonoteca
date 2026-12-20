import { db } from '../database'
import { albums, artists, songs } from '../database/schema'
import { nanoid } from 'nanoid'
import { countDistinct, eq, getTableColumns } from 'drizzle-orm'

export interface ArtistRow {
  id: string
  name: string
  sortName: string | null
  imagePath: string | null
  createdAt: Date
  updatedAt: Date
}

export function getArtistById(id: string): ArtistRow | undefined {
  return db.select().from(artists).where(eq(artists.id, id)).get()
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

export interface ArtistListRow extends ArtistRow {
  albumCount: number
  songCount: number
}

export function listArtists(): ArtistListRow[] {
  return db.select({
    ...getTableColumns(artists),
    albumCount: countDistinct(albums.id),
    songCount: countDistinct(songs.id),
  })
    .from(artists)
    .leftJoin(albums, eq(albums.artistId, artists.id))
    .leftJoin(songs, eq(songs.artistId, artists.id))
    .groupBy(artists.id)
    .orderBy(artists.name)
    .all()
}
