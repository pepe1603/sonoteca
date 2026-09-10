export type AudioFormat = 'flac' | 'mp3' | 'm4a'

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
  artwork?: Buffer
}
