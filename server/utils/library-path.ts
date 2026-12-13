import { realpath, stat } from 'node:fs/promises'
import { isAbsolute, relative, sep } from 'node:path'

export type LibraryPathResult =
  | { ok: true, path: string }
  | { ok: false, status: 400 | 403, message: string }

export const isInside = (root: string, target: string) => {
  const rel = relative(root, target)
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel))
}

export async function resolveLibraryPath(path: string, roots: string[]): Promise<LibraryPathResult> {
  if (!roots.length) return { ok: false, status: 403, message: 'LIBRARY_ROOTS not configured' }

  let real: string
  try {
    real = await realpath(path)
    if (!(await stat(real)).isDirectory()) return { ok: false, status: 400, message: 'Path is not a directory' }
  } catch {
    return { ok: false, status: 400, message: 'Path does not exist' }
  }

  const realRoots = await Promise.all(roots.map((r) => realpath(r).catch(() => r)))
  if (!realRoots.some((r) => isInside(r, real))) {
    return { ok: false, status: 403, message: 'Path outside library roots' }
  }
  return { ok: true, path: real }
}
