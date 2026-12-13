import { describe, expect, it } from 'vitest'
import { byTrack, findArt } from '../app/utils/library'

const albums = [
  { id: '1', title: 'A', artistName: 'x', hasArtwork: true },
  { id: '2', title: 'Hits', artistName: 'x', hasArtwork: true },
  { id: '3', title: 'Hits', artistName: 'y', hasArtwork: false },
]

describe('findArt', () => {
  it('usa albumId y, sin el, el titulo (con artista si es ambiguo)', () => {
    expect(findArt(albums, { albumId: '3', albumTitle: null, artistName: null })?.id).toBe('3')
    expect(findArt(albums, { albumTitle: 'A', artistName: 'otro' })?.id).toBe('1')
    expect(findArt(albums, { albumTitle: 'Hits', artistName: 'y' })?.id).toBe('3')
    expect(findArt(albums, { albumTitle: 'Hits', artistName: 'z' })).toBeUndefined()
    expect(findArt(albums, { albumTitle: null, artistName: 'x' })).toBeUndefined()
  })
})

describe('byTrack', () => {
  it('ordena por disco y pista, sin numero al final', () => {
    const l = [{ n: 'c' }, { n: 'b', discNumber: 2, trackNumber: 1 }, { n: 'a', trackNumber: 2 }, { n: 'z', trackNumber: 1 }]
    expect(byTrack<{ n: string, discNumber?: number, trackNumber?: number }>(l).map(s => s.n)).toEqual(['z', 'a', 'c', 'b'])
  })
})
