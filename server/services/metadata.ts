import { extname, basename } from 'node:path'
import { parseFile } from 'music-metadata'
import type { ExtractedAudioMetadata } from '../../shared/types'

export async function extractMetadata(filePath: string): Promise<ExtractedAudioMetadata> {
  const metadata = await parseFile(filePath)
  const picture = metadata.common.picture?.[0]
  
  return {
    title: metadata.common.title?.trim() || basename(filePath, extname(filePath)),
    artist: metadata.common.artists || (metadata.common.artist ? [metadata.common.artist] : undefined),
    album: metadata.common.album || undefined,
    albumArtist: metadata.common.albumartist ? [metadata.common.albumartist] : undefined,
    year: metadata.common.year || undefined,
    genre: metadata.common.genre || undefined,
    trackNumber: metadata.common.track?.no || undefined,
    discNumber: metadata.common.disk?.no || undefined,
    durationMs: Math.round((metadata.format.duration || 0) * 1000),
    codec: metadata.format.codec || undefined,
    bitrate: metadata.format.bitrate ? Math.round(metadata.format.bitrate) : undefined,
    sampleRate: metadata.format.sampleRate ? Math.round(metadata.format.sampleRate) : undefined,
    bitDepth: metadata.format.bitsPerSample || undefined,
    channels: metadata.format.numberOfChannels || undefined,
    composer: metadata.common.composer?.[0] || undefined,
    comment: metadata.common.comment?.map(c => c.text ?? (typeof c === 'string' ? c : '')).filter(Boolean).join('; ') || undefined,
    bpm: metadata.common.bpm || undefined,
    artwork: picture ? Buffer.from(picture.data) : undefined,
    artworkMime: picture?.format || undefined,
  }
}
