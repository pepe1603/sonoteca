import { realpathSync, unlinkSync } from 'node:fs'
import { createError } from 'h3'
import { audioFileRepository, cleanupRepository, excludedFileRepository } from '../repositories'
import { isInside } from '../utils/library-path'
import { libraryRoots } from '../utils/run-scan'
import { checkFile, libraryAnchors } from './missing'

export function identicalCopies(audioFileId: string) {
  const file = audioFileRepository.getAudioFileById(audioFileId)
  if (!file) throw createError({ statusCode: 404, statusMessage: 'Audio file not found' })
  return audioFileRepository.listBySong(file.songId)
    .filter((other) => other.id === file.id || (file.checksum !== null && other.checksum === file.checksum))
    .sort((a, b) => (a.path < b.path ? -1 : 1))
}

function isInsideRoots(path: string): boolean {
  const real = realpathSync(path)
  return libraryRoots().some((root) => {
    try {
      return isInside(realpathSync(root), real)
    } catch {
      return false
    }
  })
}

function filesToUnlink(paths: string[]): string[] {
  const anchors = libraryAnchors()
  return paths.filter((path) => {
    const status = checkFile(path, anchors)
    if (status === 'unknown') throw createError({ statusCode: 422, statusMessage: 'File not reachable' })
    if (status === 'missing') return false
    if (!isInsideRoots(path)) throw createError({ statusCode: 403, statusMessage: 'Path outside library roots' })
    return true
  })
}

export function deleteSongFiles(audioFileId: string, fromDisk: boolean) {
  const copies = identicalCopies(audioFileId)
  const ids = copies.map((copy) => copy.id)

  if (!fromDisk) {
    excludedFileRepository.excludePaths(copies.map((copy) => copy.path))
    cleanupRepository.removeAudioFiles(ids)
    return { audioFileIds: ids }
  }

  const doomed = filesToUnlink(copies.map((copy) => copy.path))
  const gone = new Set(copies.map((copy) => copy.path).filter((path) => !doomed.includes(path)))
  try {
    for (const path of doomed) {
      unlinkSync(path)
      gone.add(path)
    }
  } finally {
    cleanupRepository.removeAudioFiles(copies.filter((copy) => gone.has(copy.path)).map((copy) => copy.id))
  }
  return { audioFileIds: ids }
}
