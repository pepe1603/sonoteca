import { db } from '../database'
import { playbackState } from '../database/schema'
import { eq } from 'drizzle-orm'

const DEFAULT_ID = 'default'

export interface PlaybackStateRow {
  id: string
  songId: string | null
  audioFileId: string | null
  positionMs: number
  volume: number
  isPlaying: boolean
  shuffle: boolean
  repeatMode: 'off' | 'one' | 'all'
  updatedAt: Date
}

export interface PlaybackStatePatch {
  songId?: string | null
  audioFileId?: string | null
  positionMs?: number
  volume?: number
  isPlaying?: boolean
  shuffle?: boolean
  repeatMode?: 'off' | 'one' | 'all'
}

export function getPlaybackState(): PlaybackStateRow | undefined {
  return db.select().from(playbackState).where(eq(playbackState.id, DEFAULT_ID)).get()
}

export function upsertPlaybackState(patch: PlaybackStatePatch): PlaybackStateRow {
  const clean = Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== undefined),
  ) as PlaybackStatePatch
  const existing = getPlaybackState()
  if (existing) {
    db.update(playbackState)
      .set({ ...clean, updatedAt: new Date() })
      .where(eq(playbackState.id, DEFAULT_ID))
      .run()
    return { ...existing, ...clean, updatedAt: new Date() }
  }
  const state: PlaybackStateRow = {
    id: DEFAULT_ID,
    songId: clean.songId ?? null,
    audioFileId: clean.audioFileId ?? null,
    positionMs: clean.positionMs ?? 0,
    volume: clean.volume ?? 100,
    isPlaying: clean.isPlaying ?? false,
    shuffle: clean.shuffle ?? false,
    repeatMode: clean.repeatMode ?? 'off',
    updatedAt: new Date(),
  }
  db.insert(playbackState).values(state).run()
  return state
}