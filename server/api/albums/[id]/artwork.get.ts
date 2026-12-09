import { createError, defineEventHandler, getRouterParam, sendStream, setHeader } from 'h3'
import { createReadStream, statSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { albumRepository } from '../../../repositories'
import { artworkDir } from '../../../services/artwork'

const MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
}

export default defineEventHandler(async (event) => {
  const notFound = () => createError({ statusCode: 404, statusMessage: 'Artwork not found' })
  const id = getRouterParam(event, 'id')
  const album = id ? albumRepository.getAlbumById(id) : undefined
  if (!album?.artworkPath) throw notFound()

  const dir = resolve(artworkDir())
  const file = resolve(dir, album.artworkPath)
  const type = MIME[extname(file).toLowerCase()]
  if (!file.startsWith(dir + sep) || !type) throw notFound()

  let size: number
  try {
    size = statSync(file).size
  } catch {
    throw notFound()
  }
  setHeader(event, 'Content-Type', type)
  setHeader(event, 'Content-Length', String(size))
  setHeader(event, 'Cache-Control', 'private, max-age=86400')
  return sendStream(event, createReadStream(file))
})
