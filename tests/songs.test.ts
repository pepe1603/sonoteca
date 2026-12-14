import { beforeAll, describe, expect, it } from 'vitest'
import { migrateTestDb, webHandlerFor } from './helpers'
import { artistRepository, albumRepository, songRepository, audioFileRepository } from '../server/repositories'
import songsHandler from '../server/api/songs.get'

let handle: ReturnType<typeof webHandlerFor>
const get = (qs = '') => handle(new Request(`http://x/songs${qs}`))
const titles = async (qs = '') => ((await (await get(qs)).json()) as { title: string }[]).map((s) => s.title).sort()

beforeAll(() => {
  migrateTestDb()
  const queen = artistRepository.createArtist('Queen')
  const abba = artistRepository.createArtist('ABBA')
  const opera = albumRepository.createAlbum({ title: 'A Night at the Opera', artistId: queen.id })
  const arrival = albumRepository.createAlbum({ title: 'Arrival', artistId: abba.id })
  const mk = (title: string, artistId: string, albumId: string | null) => {
    const s = songRepository.createSong({ title, artistId, albumId })
    audioFileRepository.createAudioFile({
      songId: s.id, path: `/x/${title}.mp3`, filename: `${title}.mp3`, format: 'mp3', durationMs: 1, fileSize: 1,
    })
  }
  mk('Bohemian Rhapsody', queen.id, opera.id)
  mk('Dancing Queen', abba.id, arrival.id)
  mk('Loose Song', queen.id, null)
  mk('100% Pure_Gold', abba.id, null)
  handle = webHandlerFor('/songs', songsHandler)
})

describe('GET /api/songs', () => {
  it('sin params devuelve todo con nombres', async () => {
    const list = (await (await get()).json()) as { title: string, artistName: string, albumTitle: string | null }[]
    expect(list).toHaveLength(4)
    const b = list.find((s) => s.title === 'Bohemian Rhapsody')!
    expect(b.artistName).toBe('Queen')
    expect(b.albumTitle).toBe('A Night at the Opera')
    expect(list.find((s) => s.title === 'Loose Song')!.albumTitle).toBeNull()
  })

  it('q filtra por titulo, artista y album sin distinguir mayusculas', async () => {
    expect(await titles('?q=bohemian')).toEqual(['Bohemian Rhapsody'])
    expect(await titles('?q=ABBA')).toEqual(['100% Pure_Gold', 'Dancing Queen'])
    expect(await titles('?q=arrival')).toEqual(['Dancing Queen'])
  })

  it('q escapa % y _', async () => {
    expect(await titles('?q=' + encodeURIComponent('%'))).toEqual(['100% Pure_Gold'])
    expect(await titles('?q=' + encodeURIComponent('e_g'))).toEqual(['100% Pure_Gold'])
    expect(await titles('?q=' + encodeURIComponent('e_x'))).toEqual([])
  })

  it('limit y offset paginan', async () => {
    const all = (await (await get()).json()) as { id: string }[]
    const p1 = (await (await get('?limit=2')).json()) as { id: string }[]
    const p2 = (await (await get('?limit=2&offset=2')).json()) as { id: string }[]
    expect(p1.map((s) => s.id)).toEqual(all.slice(0, 2).map((s) => s.id))
    expect(p2.map((s) => s.id)).toEqual(all.slice(2, 4).map((s) => s.id))
  })

  it('audioFileId filtra por archivo de audio', async () => {
    const all = (await (await get()).json()) as { audioFileId: string }[]
    const one = (await (await get(`?audioFileId=${all[2].audioFileId}&limit=1`)).json()) as { audioFileId: string }[]
    expect(one).toHaveLength(1)
    expect(one[0].audioFileId).toBe(all[2].audioFileId)
    expect(await (await get('?audioFileId=nope')).json()).toEqual([])
  })

  it('400 con audioFileId repetido o vacio', async () => {
    expect((await get('?audioFileId=a&audioFileId=b')).status).toBe(400)
    expect((await get('?audioFileId=')).status).toBe(400)
  })

  it.each(['limit=0', 'limit=501', 'limit=abc', 'limit=1.5', 'offset=-1', 'offset=x'])('400 con %s', async (qs) => {
    expect((await get('?' + qs)).status).toBe(400)
  })

  it('muestra una sola fila por copias identicas, la de ruta menor', async () => {
    const song = songRepository.createSong({ title: 'Zz Copia' })
    const add = (path: string, checksum: string) => audioFileRepository.createAudioFile({
      songId: song.id, path, filename: path, format: 'mp3', durationMs: 1, fileSize: 1, checksum,
    })
    const copy = add('/x/zz_1.mp3', 'a')
    const first = add('/x/zz.mp3', 'a')
    add('/x/zz.flac', 'b')
    const rows = (await (await get('?q=zz')).json()) as { audioFileId: string }[]
    expect(rows).toHaveLength(2)
    expect(rows.map((r) => r.audioFileId)).toContain(first.id)
    expect(await titles(`?audioFileId=${copy.id}`)).toEqual(['Zz Copia'])
  })
})
