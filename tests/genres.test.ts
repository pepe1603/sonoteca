import { beforeAll, describe, expect, it } from 'vitest'
import { migrateTestDb, webHandlerFor } from './helpers'
import { audioFileRepository, genreRepository, songRepository } from '../server/repositories'
import genresHandler from '../server/api/genres.get'
import songsHandler from '../server/api/songs.get'

let rockId: string
const songsWebHandler = webHandlerFor('/songs', songsHandler)
const get = (qs: string) => songsWebHandler(new Request(`http://x/songs${qs}`))

beforeAll(() => {
  migrateTestDb()
  const [rock, pop] = genreRepository.findOrCreateGenres(['Rock', 'Pop'])
  genreRepository.findOrCreateGenres(['Vacío'])
  rockId = rock!.id
  const mk = (title: string, genreIds: string[]) => {
    const song = songRepository.createSong({ title })
    for (const format of ['mp3', 'flac'] as const) {
      audioFileRepository.createAudioFile({
        songId: song.id, path: `/x/${title}.${format}`, filename: title, format, durationMs: 1, fileSize: 1,
      })
    }
    songRepository.setSongGenres(song.id, genreIds)
  }
  mk('Uno', [rock!.id, pop!.id])
  mk('Dos', [rock!.id, rock!.id])
  mk('Tres', [])
})

describe('géneros', () => {
  it('GET /api/genres cuenta canciones, no archivos, y omite géneros vacíos', async () => {
    const res = await webHandlerFor('/genres', genresHandler)(new Request('http://x/genres'))
    const list = (await res.json()) as { name: string, songCount: number }[]
    expect(list.map((g) => [g.name, g.songCount])).toEqual([['Pop', 1], ['Rock', 2]])
  })

  it('GET /api/songs?genreId filtra y conserva todos los géneros de cada canción', async () => {
    const list = (await (await get(`?genreId=${rockId}`)).json()) as { title: string, genres: string[] }[]
    expect(list.map((s) => s.title)).toEqual(['Dos', 'Dos', 'Uno', 'Uno'])
    expect(list.at(-1)!.genres.sort()).toEqual(['Pop', 'Rock'])
    expect(await (await get('?genreId=nope')).json()).toEqual([])
  })

  it('400 con genreId vacío o repetido', async () => {
    expect((await get('?genreId=')).status).toBe(400)
    expect((await get('?genreId=a&genreId=b')).status).toBe(400)
  })
})
