import { defineEventHandler } from 'h3'
import { libraryFolderRepository } from '../repositories'
import { libraryRoots } from '../utils/run-scan'

export default defineEventHandler(() => ({
  folders: libraryFolderRepository.listFolders().map(({ id, path, name, lastScannedAt }) => ({ id, path, name, lastScannedAt })),
  roots: libraryRoots(),
}))
