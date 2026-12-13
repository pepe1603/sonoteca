import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { migrateTestDb } from './helpers'
import { scanFolder } from '../server/services/scanner'
import { albumRepository, songRepository, audioFileRepository } from '../server/repositories'

const tracks = vi.hoisted(() => new Map<string, { album: string, artist?: string, albumArtist?: string }>())

vi.mock('../server/services/metadata', () => ({
  extractMetadata: async (path: string) => {
    const { album, artist, albumArtist } = tracks.get(basename(path))!
    return {
      title: basename(path),
      album,
      artist: artist ? [artist] : undefined,
      albumArtist: albumArtist ? [albumArtist] : undefined,
      durationMs: 1000,
    }
  },
}))

const dirs: string[] = []
let n = 0

async function scanTracks(...list: { album: string, artist?: string, albumArtist?: string }[]) {
  const dir = mkdtempSync(join(tmpdir(), 'album-'))
  dirs.push(dir)
  const paths = list.map((track) => {
    const name = `${++n}.mp3`
    tracks.set(name, track)
    writeFileSync(join(dir, name), name)
    return join(dir, name)
  })
  await scanFolder(dir)
  return paths.map((path) => songRepository.getSongById(audioFileRepository.getAudioFileByPath(path)!.songId)!)
}

const albumCount = (songs: { albumId: string | null }[]) => new Set(songs.map((song) => song.albumId)).size

beforeAll(() => migrateTestDb())
afterAll(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })))

describe('agrupacion de albumes', () => {
  it.each([
    ['Culture', 'Migos, Lil Uzi Vert', 'Migos, Gucci Mane'],
    ['blue', 'yung kai, MINNIE', 'yung kai'],
    ['Separadores', 'Ana; Bea', 'ANA & Carla'],
    ['Feats', 'Ana feat. Bea', 'ana ft. Carla'],
    ['Featuring', 'Ana featuring Bea', 'Ana'],
    ['Sin artista', undefined, undefined],
  ])('une "%s"', async (album, a, b) => {
    expect(albumCount(await scanTracks({ album, artist: a }, { album, artist: b }))).toBe(1)
  })

  it('une por albumArtist sin cambiar el artista de la cancion', async () => {
    const songs = await scanTracks(
      { album: '20 Aniversario', artist: 'Pignoise & La La Love You', albumArtist: 'Pignoise' },
      { album: '20 Aniversario', artist: 'Pignoise', albumArtist: 'Pignoise' },
    )
    expect(albumCount(songs)).toBe(1)
    expect(songs[0]!.artistId).not.toBe(songs[1]!.artistId)
    expect(albumRepository.getAlbumById(songs[0]!.albumId!)!.artistId).toBe(songs[1]!.artistId)
  })

  it('une una recopilacion con albumArtist comun', async () => {
    const songs = await scanTracks(
      { album: 'Recopilatorio', artist: 'Uno', albumArtist: 'Various Artists' },
      { album: 'Recopilatorio', artist: 'Dos', albumArtist: 'Various Artists' },
    )
    expect(albumCount(songs)).toBe(1)
  })

  it('al re-escanear asigna album solo a las canciones que no tenian', async () => {
    const [sin, con] = await scanTracks(
      { album: '', artist: 'Ana' },
      { album: 'Original', artist: 'Ana' },
    )
    expect(sin!.albumId).toBeNull()
    tracks.set(`${n - 1}.mp3`, { album: 'Nuevo - Single', artist: 'Ana' })
    tracks.set(`${n}.mp3`, { album: 'Otro', artist: 'Ana' })
    await scanFolder(dirs.at(-1)!)
    expect(albumRepository.getAlbumById(songRepository.getSongById(sin!.id)!.albumId!)!.title).toBe('Nuevo - Single')
    expect(songRepository.getSongById(con!.id)!.albumId).toBe(con!.albumId)
  })

  it('separa homonimos por albumArtist', async () => {
    const songs = await scanTracks(
      { album: 'Tada Koe Hitotsu - Single', albumArtist: 'さとり' },
      { album: 'Tada Koe Hitotsu - Single', albumArtist: 'Aurora Atria' },
    )
    expect(albumCount(songs)).toBe(2)
  })

  it('separa homonimos por artista y reutiliza cualquiera de ellos', async () => {
    const songs = await scanTracks(
      { album: 'Greatest Hits', artist: 'Queen' },
      { album: 'Greatest Hits', artist: 'ABBA' },
    )
    expect(albumCount(songs)).toBe(2)
    const again = await scanTracks(
      { album: 'Greatest Hits', artist: 'Queen' },
      { album: 'Greatest Hits', artist: 'ABBA' },
    )
    expect(again.map((song) => song.albumId)).toEqual(songs.map((song) => song.albumId))
  })

  it('no confunde nombres que contienen o empiezan por un separador', async () => {
    expect(albumCount(await scanTracks(
      { album: 'Bordes', artist: 'The Feathers' },
      { album: 'Bordes', artist: 'The' },
      { album: 'Bordes', artist: '&TEAM' },
      { album: 'Bordes' },
    ))).toBe(4)
  })
})
