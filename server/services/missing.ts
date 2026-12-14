import { lstatSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { dirname } from 'node:path'
import { cleanupRepository, libraryFolderRepository } from '../repositories'
import { isInside } from '../utils/library-path'
import { libraryRoots } from '../utils/run-scan'
import type { MissingPreview } from '../../shared/types'

type Probe = 'present' | 'absent' | 'unknown'

const isGone = (error: unknown) =>
  ['ENOENT', 'ENOTDIR'].includes((error as NodeJS.ErrnoException).code ?? '')

function probe(path: string): Probe {
  try {
    statSync(path)
    return 'present'
  } catch (error) {
    if (!isGone(error)) return 'unknown'
  }
  try {
    lstatSync(path)
    return 'unknown'
  } catch (error) {
    return isGone(error) ? 'absent' : 'unknown'
  }
}

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

export function libraryAnchors(): string[] {
  const roots = libraryRoots().flatMap((root) => {
    try {
      return [root, realpathSync(root)]
    } catch {
      return [root]
    }
  })
  return [...roots, ...libraryFolderRepository.listFolders().map((folder) => folder.path)]
}

export function checkFile(path: string, anchors: string[]): 'present' | 'missing' | 'unknown' {
  const file = probe(path)
  if (file !== 'absent') return file

  const containing = anchors.filter((anchor) => isInside(anchor, path))
  if (!containing.every(isDirectory)) return 'unknown'

  let dir = dirname(path)
  let state = probe(dir)
  if (!containing.length && state !== 'present') return 'unknown'
  while (state === 'absent' && dir !== dirname(dir)) {
    dir = dirname(dir)
    state = probe(dir)
  }
  if (state !== 'present') return 'unknown'

  try {
    return readdirSync(dir).length ? 'missing' : 'unknown'
  } catch (error) {
    return isGone(error) ? 'missing' : 'unknown'
  }
}

export function findMissing(): MissingPreview {
  const anchors = libraryAnchors()
  const files = cleanupRepository.listLibraryFiles()
  const missing: MissingPreview['missing'] = []
  const unknown: MissingPreview['unknown'] = []
  const surviving = new Set<string>()

  for (const file of files) {
    const status = checkFile(file.path, anchors)
    if (status !== 'missing') surviving.add(file.songId)
    if (status === 'missing') missing.push(file)
    if (status === 'unknown') unknown.push(file)
  }

  const lost = new Set(missing.map((file) => file.songId).filter((id) => !surviving.has(id)))
  return { missing, unknown, songsRemoved: lost.size, playlistsAffected: cleanupRepository.countPlaylistsWith(lost) }
}

export function removeMissing(audioFileIds: string[]) {
  const requested = new Set(audioFileIds)
  const anchors = libraryAnchors()
  const confirmed = cleanupRepository.listLibraryFiles()
    .filter((file) => requested.has(file.audioFileId) && checkFile(file.path, anchors) === 'missing')
    .map((file) => file.audioFileId)
  return cleanupRepository.removeAudioFiles(confirmed)
}
