import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { albumRepository } from '../repositories'

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}
export const MAX_BYTES = 10 * 1024 * 1024
const SIGNATURES: Record<string, (b: Buffer) => boolean> = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
  'image/gif': (b) => ['GIF87a', 'GIF89a'].includes(b.subarray(0, 6).toString('latin1')),
}

export const isSupportedMime = (mime: string) => mime in EXTENSIONS
export const matchesMime = (buffer: Buffer, mime: string) => SIGNATURES[mime]?.(buffer) ?? false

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

export async function replaceAlbumArtwork(albumId: string, buffer: Buffer, mime: string): Promise<boolean> {
  const ext = EXTENSIONS[mime]
  if (!ext) throw new Error(`Unsupported artwork mime: ${mime}`)
  if (buffer.length > MAX_BYTES) throw new Error('Artwork too large')
  const album = albumRepository.getAlbumById(albumId)
  if (!album) return false
  const dir = artworkDir()
  await mkdir(dir, { recursive: true })
  const filename = `${albumId}.${ext}`
  await writeFile(join(dir, filename), buffer)
  albumRepository.setArtworkPath(albumId, filename)
  if (album.artworkPath && basename(album.artworkPath) !== filename) {
    await unlink(join(dir, basename(album.artworkPath))).catch(() => undefined)
  }
  return true
}
