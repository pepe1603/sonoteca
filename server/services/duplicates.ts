import { createError } from 'h3'
import { duplicateRepository } from '../repositories'
import type { DuplicateFileRow } from '../repositories/duplicate.repository'
import type { DupFile, DupGroup, DupItem } from '../../shared/types'
import { removeFiles } from './delete-song'

const SIMILAR_MS = 3000

const toFile = (r: DuplicateFileRow): DupFile => ({
  audioFileId: r.audioFileId, path: r.path, format: r.format, bitrate: r.bitrate, fileSize: r.fileSize, durationMs: r.durationMs,
})

const norm = (title: string) => title.toLowerCase().trim().replace(/\s+/g, ' ')

const quality = (files: DupFile[]) => {
  const best = files.reduce((a, b) => (b.format === 'flac' ? 1 : 0) > (a.format === 'flac' ? 1 : 0) || (b.bitrate ?? 0) > (a.bitrate ?? 0) ? b : a)
  return [best.format === 'flac' ? 2 : best.format === 'm4a' ? 1 : 0, best.bitrate ?? 0, best.fileSize]
}

function betterFirst(a: DupItem, b: DupItem) {
  const [qa, qb] = [quality(a.files), quality(b.files)]
  for (let i = 0; i < qa.length; i++) if (qa[i] !== qb[i]) return qb[i]! - qa[i]!
  return a.files[0]!.path.length - b.files[0]!.path.length
}

function bySong(rows: DuplicateFileRow[]) {
  const songs = new Map<string, DuplicateFileRow[]>()
  for (const row of rows) songs.set(row.songId, [...(songs.get(row.songId) ?? []), row])
  return songs
}

export function findDuplicates(rows = duplicateRepository.listFilesWithSongs()) {
  const identical: DupGroup[] = []
  const similar: DupGroup[] = []
  let reclaimableBytes = 0
  const songs = bySong(rows)

  for (const [songId, files] of songs) {
    const byChecksum = new Map<string, DuplicateFileRow[]>()
    for (const f of files) if (f.checksum) byChecksum.set(f.checksum, [...(byChecksum.get(f.checksum) ?? []), f])
    for (const [checksum, copies] of byChecksum) {
      if (copies.length < 2) continue
      const sorted = [...copies].sort((a, b) => a.path.length - b.path.length || (a.path < b.path ? -1 : 1))
      reclaimableBytes += sorted.slice(1).reduce((n, f) => n + f.fileSize, 0)
      identical.push({
        id: `identical:${songId}:${checksum}`,
        title: copies[0]!.title,
        artistName: copies[0]!.artistName,
        items: sorted.map((f, i) => ({ songId, albumTitle: f.albumTitle, keep: i === 0, files: [toFile(f)] })),
      })
    }
  }

  const candidates = new Map<string, { songId: string, rows: DuplicateFileRow[] }[]>()
  for (const [songId, files] of songs) {
    const first = files[0]!
    if (!first.artistId || !norm(first.title) || norm(first.title) === 'unknown title') continue
    const key = `${norm(first.title)}|${first.artistId}`
    candidates.set(key, [...(candidates.get(key) ?? []), { songId, rows: files }])
  }
  for (const [key, list] of candidates) {
    if (list.length < 2) continue
    list.sort((a, b) => a.rows[0]!.durationMs - b.rows[0]!.durationMs)
    const clusters: typeof list[] = []
    for (const song of list) {
      const cluster = clusters.at(-1)
      if (cluster && song.rows[0]!.durationMs - cluster[0]!.rows[0]!.durationMs <= SIMILAR_MS) cluster.push(song)
      else clusters.push([song])
    }
    for (const cluster of clusters) {
      if (cluster.length < 2) continue
      const items: DupItem[] = cluster.map(s => ({ songId: s.songId, albumTitle: s.rows[0]!.albumTitle, keep: false, files: s.rows.map(toFile) }))
      items.sort(betterFirst)
      items[0]!.keep = true
      similar.push({ id: `similar:${key}:${cluster[0]!.songId}`, title: cluster[0]!.rows[0]!.title, artistName: cluster[0]!.rows[0]!.artistName, items })
    }
  }
  return { identical, similar, reclaimableBytes }
}

function invalid(message: string): never {
  throw createError({ statusCode: 400, statusMessage: message })
}

export function removeDuplicates(ids: string[], fromDisk: boolean) {
  const rows = duplicateRepository.listFilesWithSongs()
  const { identical, similar } = findDuplicates(rows)
  const byId = new Map(rows.map(r => [r.audioFileId, r]))
  const requested = new Set(ids)
  if (ids.some(id => !byId.has(id))) invalid('Unknown audio file')

  const songFiles = bySong(rows)
  const wholeSongs = new Set<string>()
  for (const songId of new Set(ids.map(id => byId.get(id)!.songId))) {
    if (songFiles.get(songId)!.every(f => requested.has(f.audioFileId))) wholeSongs.add(songId)
  }

  for (const group of similar) {
    const removedItems = group.items.filter(i => wholeSongs.has(i.songId))
    if (removedItems.length === group.items.length) invalid('A group must keep at least one song')
  }
  const inSimilar = new Set(similar.flatMap(g => g.items.map(i => i.songId)))
  for (const songId of wholeSongs) if (!inSimilar.has(songId)) invalid('Song is not a duplicate')

  const inIdentical = new Map<string, DupGroup>()
  for (const group of identical) for (const item of group.items) inIdentical.set(item.files[0]!.audioFileId, group)
  for (const id of ids) {
    const songId = byId.get(id)!.songId
    if (wholeSongs.has(songId)) continue
    const group = inIdentical.get(id)
    if (!group) invalid('File is not a duplicate')
    if (group.items.every(i => requested.has(i.files[0]!.audioFileId))) invalid('A group must keep at least one file')
  }

  removeFiles(ids.map(id => ({ id, path: byId.get(id)!.path })), fromDisk)
  return { audioFileIds: ids }
}
