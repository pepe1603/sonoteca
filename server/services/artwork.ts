import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { albumRepository } from '../repositories'

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}
const MAX_BYTES = 10 * 1024 * 1024

export function artworkDir(): string {
  return process.env.ARTWORK_DIR ?? '.data/artwork'
}

export async function saveAlbumArtwork(albumId: string, buffer: Buffer, mime: string): Promise<boolean> {
  const ext = EXTENSIONS[mime]
  if (!ext) throw new Error(`Unsupported artwork mime: ${mime}`)
  if (buffer.length > MAX_BYTES) throw new Error('Artwork too large')
  const album = albumRepository.getAlbumById(albumId)
  if (!album || album.artworkPath) return false
  const dir = artworkDir()
  await mkdir(dir, { recursive: true })
  const filename = `${albumId}.${ext}`
  await writeFile(join(dir, filename), buffer)
  albumRepository.setArtworkPath(albumId, filename)
  return true
}
