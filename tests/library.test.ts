import { describe, expect, it } from 'vitest'
import { filterAlbums, filterArtists, initialOf, loadAllPages, placeholderColor, placeholderCover } from '../app/utils/library'

describe('placeholderCover', () => {
  it('es determinista por id y distinto entre ids', () => {
    expect(placeholderCover('abc')).toBe(placeholderCover('abc'))
    expect(placeholderCover('abc')).not.toBe(placeholderCover('abd'))
  })
  it('degradado en angulo con dos circulos suaves encima', () => {
    const css = placeholderCover('abc')
    expect(css.match(/radial-gradient\(/g)).toHaveLength(2)
    expect(css).toMatch(/linear-gradient\(\d+deg, hsl\(\d+ \d+% \d+%\), hsl\(\d+ \d+% \d+%\)\)$/)
  })
})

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

describe('loadAllPages', () => {
  const source = (n: number) => {
    const calls: [number, number][] = []
    const fetchPage = async (offset: number, limit: number) => {
      calls.push([offset, limit])
      return Array.from({ length: Math.max(0, Math.min(limit, n - offset)) }, (_, i) => offset + i)
    }
    return { fetchPage, calls }
  }

  it('junta todas las paginas hasta una incompleta', async () => {
    const { fetchPage, calls } = source(1100)
    const all = await loadAllPages(fetchPage, 500)
    expect(all).toHaveLength(1100)
    expect(all[0]).toBe(0)
    expect(all.at(-1)).toBe(1099)
    expect(calls).toEqual([[0, 500], [500, 500], [1000, 500]])
  })

  it('con un total exacto pide una pagina mas, que llega vacia', async () => {
    const { fetchPage, calls } = source(1000)
    expect(await loadAllPages(fetchPage, 500)).toHaveLength(1000)
    expect(calls).toHaveLength(3)
  })

  it('lista vacia y una sola pagina', async () => {
    expect(await loadAllPages(source(0).fetchPage, 500)).toEqual([])
    expect(await loadAllPages(source(3).fetchPage, 500)).toEqual([0, 1, 2])
  })

  it('propaga el error de una pagina intermedia', async () => {
    let n = 0
    await expect(loadAllPages(async () => {
      if (++n === 2) throw new Error('boom')
      return new Array(500).fill(0)
    }, 500)).rejects.toThrow('boom')
  })
})
