import { readdir, stat } from 'fs/promises'
import { join, extname } from 'path'
import { createHash } from 'crypto'
import {
  artistRepository,
  albumRepository,
  genreRepository,
  songRepository,
  audioFileRepository,
  excludedFileRepository,
} from '../repositories'
import { extractMetadata } from './metadata'
import { saveAlbumArtwork } from './artwork'
import { AUDIO_MIME_TYPES, type AudioFormat, type ExtractedAudioMetadata } from '../../shared/types'

const SUPPORTED_FORMATS: AudioFormat[] = ['flac', 'mp3', 'm4a']

export interface ScanResult {
  scanned: number
  added: number
  duplicates: number
  skipped: number
  artwork: number
}

export async function storeArtworkFor(albumId: string | null | undefined, metadata: ExtractedAudioMetadata): Promise<boolean> {
  if (!albumId || !metadata.artwork || !metadata.artworkMime) return false
  try {
    return await saveAlbumArtwork(albumId, metadata.artwork, metadata.artworkMime)
  } catch (error) {
    console.error(`Error saving artwork for album ${albumId}:`, error)
    return false
  }
}

function findOrCreateArtistAndAlbum(metadata: ExtractedAudioMetadata) {
  const artist = metadata.artist?.[0]
    ? artistRepository.findOrCreateArtist(metadata.artist[0])
    : undefined
  const albumArtist = metadata.album && metadata.albumArtist?.[0]
    ? artistRepository.findOrCreateArtist(metadata.albumArtist[0])
    : artist
  const album = metadata.album
    ? albumRepository.findOrCreateAlbum({
        title: metadata.album,
        artistId: albumArtist?.id ?? null,
        artistName: albumArtist?.name ?? null,
        year: metadata.year ?? null,
      })
    : undefined
  return { artist, album }
}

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

export async function scanFolder(folderPath: string): Promise<ScanResult> {
  const result: ScanResult = { scanned: 0, added: 0, duplicates: 0, skipped: 0, artwork: 0 }

  async function scanDir(dirPath: string) {
    const entries = await readdir(dirPath, { withFileTypes: true })

    for (const entry of entries) {
      const fullPath = join(dirPath, entry.name)

      if (entry.isDirectory()) {
        await scanDir(fullPath)
      } else if (entry.isFile()) {
        const format = getFormatFromExtension(extname(entry.name))
        if (!format || excludedFileRepository.isExcluded(fullPath)) continue

        result.scanned++

        try {
          const metadata = await extractMetadata(fullPath)
          const stats = await stat(fullPath)
          const checksum = await calculateChecksum(fullPath)

          const existingFile = audioFileRepository.getAudioFileByPath(fullPath)
          if (existingFile) {
            result.skipped++
            const existingSong = songRepository.getSongById(existingFile.songId)
            let albumId = existingSong?.albumId
            if (existingSong?.title === 'Unknown Title') songRepository.setSongTitle(existingSong.id, metadata.title)
            if (existingSong && !albumId && metadata.album) {
              albumId = findOrCreateArtistAndAlbum(metadata).album!.id
              songRepository.setSongAlbum(existingSong.id, albumId)
            }
            if (await storeArtworkFor(albumId, metadata)) result.artwork++
            continue
          }

          const duplicate = audioFileRepository.getAudioFileByChecksum(checksum)

          let songId: string
          if (duplicate) {
            songId = duplicate.songId
            if (await storeArtworkFor(songRepository.getSongById(songId)?.albumId, metadata)) result.artwork++
            result.duplicates++
          } else {
            const { artist, album } = findOrCreateArtistAndAlbum(metadata)

            const song = songRepository.createSong({
              title: metadata.title,
              artistId: artist?.id ?? null,
              albumId: album?.id ?? null,
              trackNumber: metadata.trackNumber ?? null,
              discNumber: metadata.discNumber ?? null,
              year: metadata.year ?? null,
              composer: metadata.composer ?? null,
              comment: metadata.comment ?? null,
              bpm: metadata.bpm ?? null,
            })

            if (metadata.genre?.length) {
              const genreNames = metadata.genre
                .flatMap((genre) => genre.split(/[;,/]/))
                .map((genre) => genre.trim())
                .filter(Boolean)
              const genres = genreRepository.findOrCreateGenres(genreNames)
              songRepository.setSongGenres(song.id, genres.map((genre) => genre.id))
            }

            songId = song.id
            if (await storeArtworkFor(album?.id, metadata)) result.artwork++
            result.added++
          }

          audioFileRepository.createAudioFile({
            songId,
            path: fullPath,
            filename: entry.name,
            format,
            mimeType: AUDIO_MIME_TYPES[format],
            codec: metadata.codec ?? null,
            durationMs: metadata.durationMs,
            bitrate: metadata.bitrate ?? null,
            sampleRate: metadata.sampleRate ?? null,
            bitDepth: metadata.bitDepth ?? null,
            channels: metadata.channels ?? null,
            fileSize: stats.size,
            checksum,
          })
        } catch (error) {
          console.error(`Error processing ${fullPath}:`, error)
        }
      }
    }
  }

  await scanDir(folderPath)
  return result
}