import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp, createRouter, toWebHandler } from 'h3'
import { migrateTestDb } from './helpers'
import { scanErrorMessage, scanSummary } from '../app/utils/scan'

let release: () => void = () => {}
vi.mock('../server/services/scanner', () => ({
  scanFolder: vi.fn(() => new Promise((resolve) => {
    release = () => resolve({ scanned: 3, added: 1, duplicates: 1, skipped: 1, artwork: 0 })
  })),
}))

const { default: listHandler } = await import('../server/api/folders.get')
const { default: folderScan } = await import('../server/api/folders/[id]/scan.post')
const { default: scanHandler } = await import('../server/api/scan.post')
const { default: deleteHandler } = await import('../server/api/folders/[id]/index.delete')

const handle = toWebHandler(createApp().use(createRouter()
  .get('/api/folders', listHandler)
  .delete('/api/folders/:id', deleteHandler)
  .post('/api/folders/:id/scan', folderScan)
  .post('/api/scan', scanHandler)))
const post = (url: string, body?: unknown) =>
  handle(new Request(`http://x${url}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }))

let base: string
let root: string
let outside: string
beforeAll(() => {
  migrateTestDb()
  base = mkdtempSync(join(tmpdir(), 'folders-'))
  root = join(base, 'musica')
  outside = join(base, 'otro')
  mkdirSync(root)
  mkdirSync(outside)
})
afterAll(() => rmSync(base, { recursive: true, force: true }))
beforeEach(() => {
  process.env.LIBRARY_ROOTS = root
})

describe('folders API', () => {
  it('lista vacia con roots', async () => {
    const body = await (await handle(new Request('http://x/api/folders'))).json()
    expect(body.folders).toEqual([])
    expect(body.roots).toEqual([root])
  })

  it('409 con escaneo en curso, y luego re-escanea por id', async () => {
    const first = post('/api/scan', { path: root })
    await vi.waitFor(() => expect(release).not.toBe(undefined))
    await new Promise((r) => setTimeout(r, 50))
    expect((await post('/api/scan', { path: root })).status).toBe(409)
    release()
    const done = await (await first).json()
    expect(done).toMatchObject({ added: 1, duplicates: 1, skipped: 1 })

    const list = await (await handle(new Request('http://x/api/folders'))).json()
    expect(list.folders).toHaveLength(1)
    expect(list.folders[0]).toMatchObject({ id: done.folderId, path: root })
    expect(Object.keys(list.folders[0]).sort()).toEqual(['id', 'lastScannedAt', 'name', 'path'])

    const again = post(`/api/folders/${done.folderId}/scan`)
    await new Promise((r) => setTimeout(r, 50))
    release()
    expect((await again).status).toBe(200)
  })

  it('404 id inexistente', async () => {
    expect((await post('/api/folders/nope/scan')).status).toBe(404)
  })

  it('403 si la carpeta registrada ya no esta dentro de roots', async () => {
    const list = await (await handle(new Request('http://x/api/folders'))).json()
    process.env.LIBRARY_ROOTS = outside
    expect((await post(`/api/folders/${list.folders[0].id}/scan`)).status).toBe(403)
  })

  it('quita el registro y luego responde 404', async () => {
    const list = await (await handle(new Request('http://x/api/folders'))).json()
    const url = `http://x/api/folders/${list.folders[0].id}`
    expect((await handle(new Request(url, { method: 'DELETE' }))).status).toBe(200)
    expect((await (await handle(new Request('http://x/api/folders'))).json()).folders).toEqual([])
    expect((await handle(new Request(url, { method: 'DELETE' }))).status).toBe(404)
  })
})

describe('app/utils/scan', () => {
  it('resume y traduce errores', () => {
    expect(scanSummary({ added: 2, duplicates: 1, skipped: 0 })).toBe('2 nuevas, 1 duplicadas, 0 omitidas')
    expect(scanErrorMessage(403)).toContain('LIBRARY_ROOTS')
    expect(scanErrorMessage(409)).toContain('en curso')
    expect(scanErrorMessage(undefined)).toContain('No se pudo')
  })
})
