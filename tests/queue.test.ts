import { describe, expect, it } from 'vitest'
import { insertNext, keyOf, pickNext, pickPrev, remember, removeKey, reshuffle, upcoming, pickStart, type RepeatMode } from '../app/utils/queue'

const list = ['a', 'b', 'c', 'd'].map(audioFileId => ({ audioFileId }))
const base = { list, currentId: 'b', shuffle: false, repeatMode: 'off' as const, history: [] as string[], auto: true, rank: () => 0 }

describe('pickNext', () => {
  it('advances in order', () => {
    expect(pickNext(base)).toBe('c')
  })
  it('stops at the end with off', () => {
    expect(pickNext({ ...base, currentId: 'd' })).toBeNull()
  })
  it('wraps with all', () => {
    expect(pickNext({ ...base, currentId: 'd', repeatMode: 'all' })).toBe('a')
  })
  it('one repeats on auto but advances on button', () => {
    expect(pickNext({ ...base, repeatMode: 'one' })).toBe('b')
    expect(pickNext({ ...base, repeatMode: 'one', auto: false })).toBe('c')
  })
  it('starts from the first when current is not in the list', () => {
    expect(pickNext({ ...base, currentId: 'zzz' })).toBe('a')
  })
  it('empty list gives null', () => {
    expect(pickNext({ ...base, list: [] })).toBeNull()
  })
  it('shuffle never picks current nor history', () => {
    expect(pickNext({ ...base, shuffle: true, history: ['a'] })).toBe('c')
    expect(pickNext({ ...base, shuffle: true, history: ['a'], rank: (k: string) => k === 'd' ? 0 : 1 })).toBe('d')
  })
  it('shuffle stops when all played with off on auto, restarts with all', () => {
    const h = ['a', 'c', 'd']
    expect(pickNext({ ...base, shuffle: true, history: h })).toBeNull()
    expect(pickNext({ ...base, shuffle: true, history: h, repeatMode: 'all' })).toBe('a')
    expect(pickNext({ ...base, shuffle: true, history: h, auto: false })).toBe('a')
  })
  it('shuffle with a single song returns it', () => {
    expect(pickNext({ ...base, list: [{ audioFileId: 'b' }], shuffle: true, repeatMode: 'all' })).toBe('b')
    expect(pickNext({ ...base, list: [{ audioFileId: 'b' }], shuffle: true })).toBeNull()
  })
  it('shuffle after a full cycle replays the least recently played', () => {
    expect(pickNext({ ...base, shuffle: true, repeatMode: 'all', history: ['c', 'a', 'd', 'c'] })).toBe('a')
  })
})

describe('pickPrev', () => {
  const p = { list, currentId: 'c', shuffle: false, history: [] as string[], positionMs: 1000 }
  it('restarts after 3s', () => {
    expect(pickPrev({ ...p, positionMs: 3001 })).toEqual({ restart: true })
  })
  it('goes to previous in order', () => {
    expect(pickPrev(p)).toEqual({ id: 'b' })
  })
  it('restarts at first song', () => {
    expect(pickPrev({ ...p, currentId: 'a' })).toEqual({ restart: true })
  })
  it('uses history in shuffle', () => {
    expect(pickPrev({ ...p, shuffle: true, history: ['d', 'a'] })).toEqual({ id: 'a' })
    expect(pickPrev({ ...p, shuffle: true })).toEqual({ restart: true })
  })
})

type Song = { audioFileId: string, entryId?: string }
const songs: Song[] = list
const [a, b, c, d] = songs as [Song, Song, Song, Song]
const order = ['d', 'a', 'c', 'b']

function setup(current: Song, o: { shuffle?: boolean, repeatMode?: RepeatMode, history?: string[], auto?: boolean, list?: Song[] } = {}) {
  return { list: songs, current, shuffle: false, repeatMode: 'off' as RepeatMode, history: [] as string[], auto: true, rank: (k: string) => k.startsWith('q') ? -Number(k.slice(1)) : order.indexOf(k), ...o }
}

function play(o: ReturnType<typeof setup>) {
  let { current, history } = o
  const ids: string[] = []
  while (ids.length < o.list.length - 1) {
    const id = pickNext({ ...o, history, currentId: keyOf(current) })
    if (!id) break
    ids.push(id)
    history = remember(history, keyOf(current))
    current = o.list.find(s => keyOf(s) === id)!
  }
  return ids
}

describe('insertNext', () => {
  it('inserts after the current one without mutating', () => {
    expect(insertNext(songs, b, d, 'q1').map(keyOf)).toEqual(['a', 'b', 'q1', 'c', 'd'])
    expect(songs).toHaveLength(4)
  })
  it('the last insert plays first', () => {
    const l = insertNext(insertNext(songs, b, d, 'q1'), b, a, 'q2')
    expect(upcoming(setup(b, { list: l }))).toEqual(['q2', 'q1', 'c', 'd'])
  })
  it('keeps the current one when it is not in the list', () => {
    const current = { audioFileId: 'x' }
    const l = insertNext(songs, current, current, 'q1')
    expect(l.map(keyOf)).toEqual(['x', 'q1', 'a', 'b', 'c', 'd'])
    expect(upcoming(setup(current, { list: l }))[0]).toBe('q1')
  })
  it('the same song twice in the queue plays twice', () => {
    const l = insertNext(songs, b, b, 'q1')
    expect(upcoming(setup(b, { list: l }))).toEqual(['q1', 'c', 'd'])
  })
})

describe('removeKey', () => {
  it('removing the previous one keeps what follows', () => {
    const l = removeKey(songs, 'a')
    expect(upcoming(setup(b, { list: l }))).toEqual(['c', 'd'])
    expect(pickPrev({ list: l, currentId: 'b', shuffle: false, history: [], positionMs: 0 })).toEqual({ restart: true })
  })
  it('removes only one of two copies', () => {
    expect(removeKey(insertNext(songs, b, c, 'q1'), 'q1').map(keyOf)).toEqual(['a', 'b', 'c', 'd'])
  })
})

describe('upcoming', () => {
  it('follows repeat without duplicating the list', () => {
    expect(upcoming(setup(c))).toEqual(['d'])
    expect(upcoming(setup(c, { repeatMode: 'all' }))).toEqual(['d', 'a', 'b'])
    expect(upcoming(setup(d))).toEqual([])
    expect(upcoming(setup(c, { repeatMode: 'one', auto: false }))).toEqual(['d'])
  })
  it('matches next and end of song in every mode', () => {
    for (const shuffle of [false, true]) {
      for (const repeatMode of ['off', 'all'] as const) {
        for (const auto of [true, false]) {
          const o = setup(b, { shuffle, repeatMode, auto, history: ['a'] })
          const shown = upcoming(o)
          expect(play(o).slice(0, shown.length)).toEqual(shown)
        }
      }
    }
  })
  it('shuffle keeps play next first, also when toggled after inserting', () => {
    const l = insertNext(songs, b, c, 'q1')
    expect(upcoming(setup(b, { list: l, shuffle: true }))).toEqual(['q1', 'd', 'a', 'c'])
    const ranks = new Map([['q1', -1], ['q2', -2], ['a', 0.5]])
    reshuffle(ranks, ['q2'])
    expect([...ranks.keys()]).toEqual(['q1'])
  })
})

describe('pickStart', () => {
  const s = (id: string, audio = true) => ({ audioFileId: audio ? id : '', entryId: undefined, id })

  it('sin aleatorio empieza por la primera con audio', () => {
    expect(pickStart([s('a', false), s('b'), s('c')], false)?.id).toBe('b')
  })

  it('con aleatorio elige entre las que tienen audio', () => {
    const list = [s('a'), s('b', false), s('c')]
    expect(pickStart(list, true, () => 0)?.id).toBe('a')
    expect(pickStart(list, true, () => 0.99)?.id).toBe('c')
  })

  it('devuelve undefined si no hay nada reproducible', () => {
    expect(pickStart([], true)).toBeUndefined()
    expect(pickStart([s('a', false)], false)).toBeUndefined()
  })
})
