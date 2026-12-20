export type AudioFormat = 'flac' | 'mp3' | 'm4a'

export const AUDIO_MIME_TYPES: Record<AudioFormat, string> = {
  flac: 'audio/flac',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
}

export type ArtistRole = 'primary' | 'featured' | 'remixer' | 'composer'

export type RepeatMode = 'off' | 'one' | 'all'

export interface ExtractedAudioMetadata {
  title: string
  artist?: string[]
  album?: string
  albumArtist?: string[]
  year?: number
  genre?: string[]
  trackNumber?: number
  discNumber?: number
  durationMs: number
  codec?: string
  bitrate?: number
  sampleRate?: number
  bitDepth?: number
  channels?: number
  composer?: string
  comment?: string
  bpm?: number
  artwork?: Buffer
  artworkMime?: string
}

export interface MissingFile {
  audioFileId: string
  songId: string
  title: string
  artistName: string | null
  path: string
}

export interface MissingPreview {
  missing: MissingFile[]
  unknown: MissingFile[]
  songsRemoved: number
  playlistsAffected: number
}

export interface DupFile {
  audioFileId: string
  path: string
  format: string
  bitrate: number | null
  fileSize: number
  durationMs: number
}

export interface DupItem {
  songId: string
  albumTitle: string | null
  keep: boolean
  files: DupFile[]
}

export interface DupGroup {
  id: string
  title: string
  artistName: string | null
  items: DupItem[]
}

export interface DuplicatesResult {
  identical: DupGroup[]
  similar: DupGroup[]
  reclaimableBytes: number
}
