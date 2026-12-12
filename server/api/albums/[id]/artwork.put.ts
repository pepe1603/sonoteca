import { createError, defineEventHandler, getHeader, getRouterParam, readRawBody } from 'h3'
import { albumRepository } from '../../../repositories'
import { isSupportedMime, matchesMime, MAX_BYTES, replaceAlbumArtwork } from '../../../services/artwork'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id || !albumRepository.getAlbumById(id)) throw createError({ statusCode: 404, statusMessage: 'Album not found' })
  const mime = (getHeader(event, 'content-type') ?? '').split(';')[0]!.trim().toLowerCase()
  if (!isSupportedMime(mime)) throw createError({ statusCode: 415, statusMessage: 'Unsupported image type' })
  const tooLarge = () => createError({ statusCode: 413, statusMessage: 'Artwork too large' })
  if (Number(getHeader(event, 'content-length') ?? 0) > MAX_BYTES) throw tooLarge()
  const body = await readRawBody(event, false)
  if (!body?.length) throw createError({ statusCode: 400, statusMessage: 'Empty body' })
  if (body.length > MAX_BYTES) throw tooLarge()
  if (!matchesMime(body, mime)) throw createError({ statusCode: 415, statusMessage: 'Image content does not match type' })
  await replaceAlbumArtwork(id, body, mime)
  return { success: true }
})
