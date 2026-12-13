import type { PlayerSong } from '../composables/usePlayer'

export interface PlaylistEntry {
  id: string
  songId: string
  title: string
  artistName: string | null
  albumTitle: string | null
  albumId?: string | null
  audioFileId: string | null
  durationMs: number | null
  format: string | null
}

export function toPlayerSong(e: PlaylistEntry): PlayerSong {
  return {
    id: e.songId,
    entryId: e.id,
    title: e.title,
    artistName: e.artistName ?? '',
    albumTitle: e.albumTitle,
    ...(e.albumId ? { albumId: e.albumId } : {}),
    durationMs: e.durationMs ?? 0,
    format: e.format ?? '',
    audioFileId: e.audioFileId ?? '',
  }
}

export function moveEntry<T>(list: T[], index: number, delta: -1 | 1): T[] {
  const to = index + delta
  if (to < 0 || to >= list.length) return list
  const next = [...list]
  ;[next[index], next[to]] = [next[to]!, next[index]!]
  return next
}
