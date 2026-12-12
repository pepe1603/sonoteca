import { describe, expect, it } from 'vitest'
import { moveEntry, toPlayerSong } from '../app/utils/playlist'
import { currentKey, pickNext, pickPrev } from '../app/utils/queue'

const entry = { id: 'e1', songId: 's1', title: 'T', artistName: null, albumTitle: 'Al', audioFileId: 'f1', durationMs: null, format: 'mp3' }
const dup = [['e1', 'a'], ['e2', 'b'], ['e3', 'a'], ['e4', 'c']].map(([entryId, audioFileId]) => ({ entryId: entryId!, audioFileId: audioFileId! }))
const base = { list: dup, shuffle: false, repeatMode: 'off' as const, history: [] as string[], auto: true, rand: () => 0 }

describe('toPlayerSong', () => {
  it('usa el id de la cancion y conserva el de la entrada', () => {
    expect(toPlayerSong(entry)).toEqual({ id: 's1', entryId: 'e1', title: 'T', artistName: '', albumTitle: 'Al', durationMs: 0, format: 'mp3', audioFileId: 'f1' })
  })
  it('sin archivo queda con audioFileId vacio', () => {
    expect(toPlayerSong({ ...entry, audioFileId: null }).audioFileId).toBe('')
  })
})

describe('moveEntry', () => {
  it('sube y baja sin mutar', () => {
    const l = ['a', 'b', 'c']
    expect(moveEntry(l, 1, -1)).toEqual(['b', 'a', 'c'])
    expect(moveEntry(l, 1, 1)).toEqual(['a', 'c', 'b'])
    expect(l).toEqual(['a', 'b', 'c'])
  })
  it('no hace nada en los extremos', () => {
    expect(moveEntry(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
    expect(moveEntry(['a', 'b'], 1, 1)).toEqual(['a', 'b'])
  })
})

describe('cola con canciones repetidas', () => {
  it('avanza por entrada y no entra en bucle', () => {
    expect(pickNext({ ...base, currentId: 'e3' })).toBe('e4')
    expect(pickPrev({ list: dup, currentId: 'e3', shuffle: false, history: [], positionMs: 0 })).toEqual({ id: 'e2' })
  })
  it('currentKey prefiere la entrada y cae al archivo', () => {
    expect(currentKey(dup, dup[2]!)).toBe('e3')
    expect(currentKey(dup, { audioFileId: 'c' })).toBe('e4')
    expect(currentKey([{ audioFileId: 'a' }], dup[2]!)).toBe('a')
    expect(currentKey(dup, { audioFileId: 'zz' })).toBe('zz')
    expect(currentKey(dup, null)).toBeNull()
  })
})
