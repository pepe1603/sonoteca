import { readdir, stat } from 'fs/promises'
import { join, extname } from 'path'
import { createHash } from 'crypto'
import { nanoid } from 'nanoid'
import { db } from '../database'
import { artists, albums, songs, audioFiles } from '../database/schema'
import { extractMetadata } from './metadata'
import type { AudioFormat } from '../../shared/types'

const SUPPORTED_FORMATS: AudioFormat[] = ['flac', 'mp3', 'm4a']

function getFormatFromExtension(ext: string): AudioFormat | null {
  const lower = ext.toLowerCase().replace('.', '')
  if (SUPPORTED_FORMATS.includes(lower as AudioFormat)) {
    return lower as AudioFormat
  }
  return null
}

async function calculateChecksum(filePath: string): Promise<string> {
  const { readFile } = await import('fs/promises')
  const fileBuffer = await readFile(filePath)
  return createHash('sha256').update(fileBuffer).digest('hex')
}

export async function scanFolder(folderPath: string): Promise<{ scanned: number; added: number }> {
  let scanned = 0
  let added = 0

  async function scanDir(dirPath: string) {
    const entries = await readdir(dirPath, { withFileTypes: true })

    for (const entry of entries) {
      const fullPath = join(dirPath, entry.name)

      if (entry.isDirectory()) {
        await scanDir(fullPath)
      } else if (entry.isFile()) {
        const format = getFormatFromExtension(extname(entry.name))
        if (!format) continue

        scanned++

        try {
          const metadata = await extractMetadata(fullPath)
          const stats = await stat(fullPath)
          const checksum = await calculateChecksum(fullPath)

          const existingFile = db.select()
            .from(audioFiles)
            .where((audioFiles) => audioFiles.path === fullPath)
            .get()

          if (existingFile) continue

          let artistId: string | null = null
          if (metadata.artist && metadata.artist.length > 0) {
            const artistName = metadata.artist[0]
            const existingArtist = db.select()
              .from(artists)
              .where((artists) => artists.name === artistName)
              .get()

            if (existingArtist) {
              artistId = existingArtist.id
            } else {
              const newArtistId = nanoid()
              db.insert(artists).values({
                id: newArtistId,
                name: artistName,
                createdAt: new Date(),
                updatedAt: new Date(),
              }).run()
              artistId = newArtistId
            }
          }

          let albumId: string | null = null
          if (metadata.album) {
            const existingAlbum = db.select()
              .from(albums)
              .where((albums) => albums.title === metadata.album!)
              .get()

            if (existingAlbum) {
              albumId = existingAlbum.id
            } else {
              const newAlbumId = nanoid()
              db.insert(albums).values({
                id: newAlbumId,
                title: metadata.album,
                artistId,
                year: metadata.year,
                createdAt: new Date(),
                updatedAt: new Date(),
              }).run()
              albumId = newAlbumId
            }
          }

          const songId = nanoid()
          db.insert(songs).values({
            id: songId,
            title: metadata.title,
            artistId,
            albumId,
            trackNumber: metadata.trackNumber,
            discNumber: metadata.discNumber,
            year: metadata.year,
            genre: metadata.genre?.[0],
            createdAt: new Date(),
            updatedAt: new Date(),
          }).run()

          db.insert(audioFiles).values({
            id: nanoid(),
            songId,
            path: fullPath,
            filename: entry.name,
            format,
            durationMs: metadata.durationMs,
            codec: metadata.codec,
            bitrate: metadata.bitrate,
            sampleRate: metadata.sampleRate,
            bitDepth: metadata.bitDepth,
            channels: metadata.channels,
            fileSize: stats.size,
            checksum,
            createdAt: new Date(),
            updatedAt: new Date(),
          }).run()

          added++
        } catch (error) {
          console.error(`Error processing ${fullPath}:`, error)
        }
      }
    }
  }

  await scanDir(folderPath)
  return { scanned, added }
}
