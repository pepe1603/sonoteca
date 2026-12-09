import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp, createRouter, toWebHandler } from 'h3'
import { migrateTestDb } from './helpers'
import { libraryFolderRepository } from '../server/repositories'
import { resolveLibraryPath } from '../server/utils/library-path'
import scanHandler from '../server/api/scan.post'

const handle = toWebHandler(createApp().use(createRouter().post('/api/scan', scanHandler)))
const scan = (body: unknown) =>
  handle(new Request('http://x/api/scan', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }))

let base: string
let root: string
let evil: string
let outside: string
beforeAll(() => {
  migrateTestDb()
  base = mkdtempSync(join(tmpdir(), 'scan-'))
  root = join(base, 'musica')
  evil = join(base, 'musica-malo')
  outside = join(base, 'otro')
  for (const d of [root, evil, outside, join(root, 'sub')]) mkdirSync(d)
  symlinkSync(outside, join(root, 'escape'))
})
afterAll(() => rmSync(base, { recursive: true, force: true }))
beforeEach(() => {
  process.env.LIBRARY_ROOTS = root
})

describe('resolveLibraryPath', () => {
  it('acepta dentro, rechaza el resto', async () => {
    expect(await resolveLibraryPath(join(root, 'sub'), [root])).toMatchObject({ ok: true })
    expect(await resolveLibraryPath(root, [root])).toMatchObject({ ok: true })
    expect(await resolveLibraryPath(evil, [root])).toMatchObject({ ok: false, status: 403 })
    expect(await resolveLibraryPath(join(root, 'escape'), [root])).toMatchObject({ ok: false, status: 403 })
    expect(await resolveLibraryPath(join(root, 'nada'), [root])).toMatchObject({ ok: false, status: 400 })
    expect(await resolveLibraryPath(root, [])).toMatchObject({ ok: false, status: 403 })
  })
})

describe('POST /api/scan', () => {
  it('400 con body invalido', async () => {
    expect((await scan({})).status).toBe(400)
    expect((await scan({ path: '' })).status).toBe(400)
    expect((await scan({ path: root, name: 5 })).status).toBe(400)
  })
  it('403 fuera de roots, prefijo enganoso y symlink', async () => {
    expect((await scan({ path: outside })).status).toBe(403)
    expect((await scan({ path: evil })).status).toBe(403)
    expect((await scan({ path: join(root, 'escape') })).status).toBe(403)
    expect((await scan({ path: join(root, '..', 'otro') })).status).toBe(403)
  })
  it('400 inexistente y no se registra', async () => {
    const missing = join(root, 'no-existe')
    expect((await scan({ path: missing })).status).toBe(400)
    expect(libraryFolderRepository.findFolderByPath(missing)).toBeUndefined()
  })
  it('403 sin LIBRARY_ROOTS', async () => {
    delete process.env.LIBRARY_ROOTS
    expect((await scan({ path: root })).status).toBe(403)
  })
  it('ok dentro de roots', async () => {
    const res = await scan({ path: join(root, 'sub'), name: 'Sub' })
    expect(res.status).toBe(200)
    const body = (await res.json()) as { scanned: number }
    expect(body.scanned).toBe(0)
    expect(libraryFolderRepository.findFolderByPath(join(root, 'sub'))).toBeDefined()
  })
})
