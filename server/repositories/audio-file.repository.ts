import { db } from '../database'
import { audioFiles } from '../database/schema'
import { nanoid } from 'nanoid'
import { eq } from 'drizzle-orm'

export interface AudioFileRow {
  id: string
  songId: string
  path: string
  filename: string
  format: 'flac' | 'mp3' | 'm4a'
  mimeType: string | null
  codec: string | null
  durationMs: number
  bitrate: number | null
  sampleRate: number | null
  bitDepth: number | null
  channels: number | null
  fileSize: number
  checksum: string | null
  createdAt: Date
  updatedAt: Date
}

export function getAudioFileByPath(path: string): AudioFileRow | undefined {
  return db.select().from(audioFiles).where(eq(audioFiles.path, path)).get()
}

export function getAudioFileById(id: string): AudioFileRow | undefined {
  return db.select().from(audioFiles).where(eq(audioFiles.id, id)).get()
}

export function getAudioFileByChecksum(checksum: string): AudioFileRow | undefined {
  return db.select().from(audioFiles).where(eq(audioFiles.checksum, checksum)).get()
}

export function listBySong(songId: string): AudioFileRow[] {
  return db.select().from(audioFiles).where(eq(audioFiles.songId, songId)).all()
}

export function createAudioFile(data: {
  songId: string
  path: string
  filename: string
  format: 'flac' | 'mp3' | 'm4a'
  mimeType?: string | null
  codec?: string | null
  durationMs: number
  bitrate?: number | null
  sampleRate?: number | null
  bitDepth?: number | null
  channels?: number | null
  fileSize: number
  checksum?: string | null
}): AudioFileRow {
  const now = new Date()
  const file: AudioFileRow = {
    id: nanoid(),
    songId: data.songId,
    path: data.path,
    filename: data.filename,
    format: data.format,
    mimeType: data.mimeType ?? null,
    codec: data.codec ?? null,
    durationMs: data.durationMs,
    bitrate: data.bitrate ?? null,
    sampleRate: data.sampleRate ?? null,
    bitDepth: data.bitDepth ?? null,
    channels: data.channels ?? null,
    fileSize: data.fileSize,
    checksum: data.checksum ?? null,
    createdAt: now,
    updatedAt: now,
  }
  db.insert(audioFiles).values(file).run()
  return file
}