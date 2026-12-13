import { createError, defineEventHandler, readBody } from 'h3'
import { audioFileRepository, playbackRepository, songRepository } from '../repositories'

const optional = (value: unknown, valid: (v: any) => boolean) => value === undefined || value === null || valid(value)
const isId = (v: unknown) => typeof v === 'string' && v !== ''
const isIntUpTo = (max: number) => (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max
const isBool = (v: unknown) => typeof v === 'boolean'

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => null)
  const { songId, audioFileId, positionMs, volume, isPlaying, shuffle, repeatMode } = body ?? {}

  const valid = typeof body === 'object' && body !== null
    && optional(songId, isId)
    && optional(audioFileId, isId)
    && optional(positionMs, isIntUpTo(Number.MAX_SAFE_INTEGER))
    && optional(volume, isIntUpTo(100))
    && optional(isPlaying, isBool)
    && optional(shuffle, isBool)
    && optional(repeatMode, (v) => ['off', 'one', 'all'].includes(v))
  if (!valid) throw createError({ statusCode: 400, statusMessage: 'Invalid playback state' })

  if ((songId && !songRepository.getSongById(songId)) || (audioFileId && !audioFileRepository.getAudioFileById(audioFileId))) {
    throw createError({ statusCode: 404, statusMessage: 'Song or audio file not found' })
  }

  playbackRepository.upsertPlaybackState({
    songId,
    audioFileId,
    positionMs: positionMs ?? undefined,
    volume: volume ?? undefined,
    isPlaying: isPlaying ?? undefined,
    shuffle: shuffle ?? undefined,
    repeatMode: repeatMode ?? undefined,
  })

  return { success: true }
})
