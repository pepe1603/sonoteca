import { db } from '../database'
import { genres, songGenres } from '../database/schema'
import { nanoid } from 'nanoid'
import { count, eq, getTableColumns } from 'drizzle-orm'

export interface GenreRow {
  id: string
  name: string
  normalizedName: string
  createdAt: Date
}

export function normalizeGenreName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
}

export function getGenreByNormalizedName(normalizedName: string): GenreRow | undefined {
  return db.select().from(genres).where(eq(genres.normalizedName, normalizedName)).get()
}

export function findOrCreateGenres(names: string[]): GenreRow[] {
  const normalized = [...new Set(names.map((name) => name.trim()).filter(Boolean))]
  return normalized.map((name) => {
    const normalizedName = normalizeGenreName(name)
    const existing = getGenreByNormalizedName(normalizedName)
    if (existing) return existing
    const genre: GenreRow = {
      id: nanoid(),
      name,
      normalizedName,
      createdAt: new Date(),
    }
    db.insert(genres).values(genre).run()
    return genre
  })
}

export function listGenres(): (GenreRow & { songCount: number })[] {
  return db.select({ ...getTableColumns(genres), songCount: count(songGenres.songId) })
    .from(genres)
    .innerJoin(songGenres, eq(songGenres.genreId, genres.id))
    .groupBy(genres.id)
    .orderBy(genres.name)
    .all()
}