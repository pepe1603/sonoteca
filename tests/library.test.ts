import { describe, expect, it } from 'vitest'
import { filterAlbums, filterArtists, initialOf, placeholderColor } from '../app/utils/library'

describe('placeholder', () => {
  it('color determinista por id y valido', () => {
    expect(placeholderColor('abc')).toBe(placeholderColor('abc'))
    expect(placeholderColor('abc')).not.toBe(placeholderColor('abd'))
    expect(placeholderColor('abc')).toMatch(/^hsl\(\d+ \d+% \d+%\)$/)
  })
  it('inicial en mayuscula, con fallback', () => {
    expect(initialOf('  álbum')).toBe('Á')
    expect(initialOf('')).toBe('?')
    expect(initialOf(null)).toBe('?')
  })
})

describe('filtros', () => {
  const albums = [
    { title: 'Canción', artistName: 'Björk' },
    { title: 'Other', artistName: null },
  ]
  it('albumes por titulo o artista sin acentos ni mayusculas', () => {
    expect(filterAlbums(albums, 'CANCION')).toEqual([albums[0]])
    expect(filterAlbums(albums, 'bjork')).toEqual([albums[0]])
    expect(filterAlbums(albums, 'oth')).toEqual([albums[1]])
    expect(filterAlbums(albums, '  ')).toEqual(albums)
  })
  it('artistas por nombre', () => {
    const a = [{ name: 'Sigur Rós' }, { name: 'Blur' }]
    expect(filterArtists(a, 'ros')).toEqual([a[0]])
  })
})
