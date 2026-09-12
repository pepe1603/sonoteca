import { db } from '../database'
import { playlists, playlistSongs, songs, audioFiles } from '../database/schema'
import { nanoid } from 'nanoid'
import { eq, count, desc, sql } from 'drizzle-orm'

export interface PlaylistRow {
  id: string
  name: string
  description: string | null
  createdAt: Date
  updatedAt: Date
}

export interface PlaylistWithCountRow extends PlaylistRow {
  songCount: number
}

export function createPlaylist(data: {
  name: string
  description?: string | null
}): PlaylistRow {
  const now = new Date()
  const playlist: PlaylistRow = {
    id: nanoid(),
    name: data.name,
    description: data.description ?? null,
    createdAt: now,
    updatedAt: now,
  }
  db.insert(playlists).values(playlist).run()
  return playlist
}

export function listPlaylists(): PlaylistWithCountRow[] {
  return db.select({
    id: playlists.id,
    name: playlists.name,
    description: playlists.description,
    createdAt: playlists.createdAt,
    updatedAt: playlists.updatedAt,
    songCount: count(playlistSongs.id),
  })
    .from(playlists)
    .leftJoin(playlistSongs, eq(playlistSongs.playlistId, playlists.id))
    .groupBy(playlists.id)
    .all()
}

export function getPlaylistById(id: string): PlaylistRow | undefined {
  return db.select().from(playlists).where(eq(playlists.id, id)).get()
}

export function updatePlaylist(id: string, data: {
  name?: string
  description?: string | null
}): PlaylistRow | undefined {
  const existing = getPlaylistById(id)
  if (!existing) return undefined
  const patch = {
    name: data.name ?? existing.name,
    description: data.description !== undefined ? data.description : existing.description,
    updatedAt: new Date(),
  }
  db.update(playlists).set(patch).where(eq(playlists.id, id)).run()
  return { ...existing, ...patch }
}

export function deletePlaylist(id: string): boolean {
  const result = db.delete(playlists).where(eq(playlists.id, id)).run()
  return result.changes > 0
}

export interface PlaylistSongEntryRow {
  id: string
  position: number
  addedAt: Date
  songId: string
  title: string
  artistId: string | null
  albumId: string | null
  audioFileId: string | null
  durationMs: number | null
  format: string | null
}

export function listPlaylistSongs(playlistId: string): PlaylistSongEntryRow[] {
  return db.select({
    id: playlistSongs.id,
    position: playlistSongs.position,
    addedAt: playlistSongs.addedAt,
    songId: songs.id,
    title: songs.title,
    artistId: songs.artistId,
    albumId: songs.albumId,
    audioFileId: sql<string | null>`(SELECT af.id FROM ${audioFiles} af WHERE af.song_id = ${songs.id} LIMIT 1)`,
    durationMs: sql<number | null>`(SELECT af.duration_ms FROM ${audioFiles} af WHERE af.song_id = ${songs.id} LIMIT 1)`,
    format: sql<string | null>`(SELECT af.format FROM ${audioFiles} af WHERE af.song_id = ${songs.id} LIMIT 1)`,
  })
    .from(playlistSongs)
    .innerJoin(songs, eq(playlistSongs.songId, songs.id))
    .where(eq(playlistSongs.playlistId, playlistId))
    .orderBy(playlistSongs.position, playlistSongs.addedAt)
    .all()
}

export function addSongToPlaylist(playlistId: string, songId: string): PlaylistSongEntryRow | undefined {
  const playlist = getPlaylistById(playlistId)
  if (!playlist) return undefined
  const last = db.select({ position: playlistSongs.position })
    .from(playlistSongs)
    .where(eq(playlistSongs.playlistId, playlistId))
    .orderBy(desc(playlistSongs.position))
    .limit(1)
    .get()
  const now = new Date()
  const entry = {
    id: nanoid(),
    playlistId,
    songId,
    position: (last?.position ?? -1) + 1,
    addedAt: now,
  }
  db.insert(playlistSongs).values(entry).run()
  const result = db.select({
    id: playlistSongs.id,
    position: playlistSongs.position,
    addedAt: playlistSongs.addedAt,
    songId: songs.id,
    title: songs.title,
    artistId: songs.artistId,
    albumId: songs.albumId,
    audioFileId: sql<string | null>`(SELECT af.id FROM ${audioFiles} af WHERE af.song_id = ${songs.id} LIMIT 1)`,
    durationMs: sql<number | null>`(SELECT af.duration_ms FROM ${audioFiles} af WHERE af.song_id = ${songs.id} LIMIT 1)`,
    format: sql<string | null>`(SELECT af.format FROM ${audioFiles} af WHERE af.song_id = ${songs.id} LIMIT 1)`,
  })
    .from(playlistSongs)
    .innerJoin(songs, eq(playlistSongs.songId, songs.id))
    .where(eq(playlistSongs.id, entry.id))
    .get()
  if (!result) return undefined
  return result
}

export function removePlaylistEntry(entryId: string): boolean {
  const result = db.delete(playlistSongs).where(eq(playlistSongs.id, entryId)).run()
  return result.changes > 0
}