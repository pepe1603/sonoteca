import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { migrateTestDb } from './helpers'
import { scanFolder } from '../server/services/scanner'
import { audioFileRepository, songRepository } from '../server/repositories'

const frame = Buffer.concat([Buffer.from([0xff, 0xfb, 0x90, 0x00]), Buffer.alloc(413)])
const untagged = Buffer.concat(Array.from({ length: 10 }, () => frame))
const dir = mkdtempSync(join(tmpdir(), 'untitled-'))
const path = join(dir, 'Bazooka - Miami XO.mp3')
const song = () => songRepository.getSongById(audioFileRepository.getAudioFileByPath(path)!.songId)!

beforeAll(() => {
  migrateTestDb()
  writeFileSync(path, untagged)
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe('archivos sin etiqueta de titulo', () => {
  it('usa el nombre del archivo sin extension', async () => {
    await scanFolder(dir)
    expect(song().title).toBe('Bazooka - Miami XO')
  })

  it('al re-escanear corrige los que quedaron como Unknown Title', async () => {
    songRepository.setSongTitle(song().id, 'Unknown Title')
    await scanFolder(dir)
    expect(song().title).toBe('Bazooka - Miami XO')
  })

  it('al re-escanear no pisa un titulo que ya existe', async () => {
    songRepository.setSongTitle(song().id, 'Otro')
    await scanFolder(dir)
    expect(song().title).toBe('Otro')
  })
})
