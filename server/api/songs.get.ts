import { createError, defineEventHandler, getQuery } from 'h3'
import { songRepository } from '../repositories'

function intParam(value: unknown, name: string, min: number, max: number): number | undefined {
  if (value === undefined) return undefined
  const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN
  if (!Number.isSafeInteger(n) || n < min || n > max) {
    throw createError({ statusCode: 400, statusMessage: `Invalid ${name}` })
  }
  return n
}

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  if (query.q !== undefined && typeof query.q !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid q' })
  }
  for (const name of ['audioFileId', 'albumId', 'artistId']) {
    const v = query[name]
    if (v !== undefined && (typeof v !== 'string' || !v)) {
      throw createError({ statusCode: 400, statusMessage: `Invalid ${name}` })
    }
  }
  return songRepository.listSongsWithAudio({
    q: query.q?.trim() || undefined,
    audioFileId: query.audioFileId,
    albumId: query.albumId as string | undefined,
    artistId: query.artistId as string | undefined,
    limit: intParam(query.limit, 'limit', 1, 500),
    offset: intParam(query.offset, 'offset', 0, Number.MAX_SAFE_INTEGER),
  })
})
