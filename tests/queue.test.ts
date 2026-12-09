import { describe, expect, it } from 'vitest'
import { pickNext, pickPrev } from '../app/utils/queue'

const list = ['a', 'b', 'c', 'd'].map(audioFileId => ({ audioFileId }))
const base = { list, currentId: 'b', shuffle: false, repeatMode: 'off' as const, history: [] as string[], auto: true, rand: () => 0 }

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
    expect(pickNext({ ...base, shuffle: true, history: ['a'], rand: () => 0.99 })).toBe('d')
  })
  it('shuffle stops when all played with off on auto, restarts with all', () => {
    const h = ['a', 'c', 'd']
    expect(pickNext({ ...base, shuffle: true, history: h })).toBeNull()
    expect(pickNext({ ...base, shuffle: true, history: h, repeatMode: 'all' })).toBe('a')
    expect(pickNext({ ...base, shuffle: true, history: h, auto: false })).toBe('a')
  })
  it('shuffle with a single song returns it', () => {
    expect(pickNext({ ...base, list: [{ audioFileId: 'b' }], shuffle: true, repeatMode: 'all' })).toBe('b')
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
