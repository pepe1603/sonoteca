export function placeholderColor(id: string): string {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return `hsl(${h % 360} 45% 32%)`
}

export function initialOf(title: string | null | undefined): string {
  return title?.trim().charAt(0).toLocaleUpperCase() || '?'
}

export function normalize(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

export function filterAlbums<T extends { title: string, artistName: string | null }>(list: T[], q: string): T[] {
  const n = normalize(q)
  if (!n) return list
  return list.filter(a => normalize(a.title).includes(n) || normalize(a.artistName ?? '').includes(n))
}

export function filterArtists<T extends { name: string }>(list: T[], q: string): T[] {
  const n = normalize(q)
  return n ? list.filter(a => normalize(a.name).includes(n)) : list
}

export interface ArtAlbum { id: string, title: string, artistName: string | null, hasArtwork: boolean, updatedAt?: string }

// History entries carry no albumId, so fall back to the title; ambiguous titles need a matching artist.
export function findArt(albums: ArtAlbum[], song: { albumId?: string | null, albumTitle: string | null, artistName: string | null }): ArtAlbum | undefined {
  if (song.albumId) return albums.find(a => a.id === song.albumId)
  if (!song.albumTitle) return undefined
  const same = albums.filter(a => a.title === song.albumTitle)
  return same.length === 1 ? same[0] : same.find(a => a.artistName === song.artistName)
}

export function byTrack<T extends { discNumber?: number | null, trackNumber?: number | null }>(list: T[]): T[] {
  return [...list].sort((a, b) => (a.discNumber ?? 1) - (b.discNumber ?? 1) || (a.trackNumber ?? Infinity) - (b.trackNumber ?? Infinity) || 0)
}

export async function loadAllPages<T>(fetchPage: (offset: number, limit: number) => Promise<T[]>, pageSize = 500): Promise<T[]> {
  const all: T[] = []
  let page: T[]
  do {
    page = await fetchPage(all.length, pageSize)
    all.push(...page)
  } while (page.length === pageSize)
  return all
}

export function placeholderCover(id: string): string {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const hue = h % 360
  const hue2 = (hue + 40 + (h >>> 9) % 60) % 360
  const angle = 20 + (h >>> 4) % 300
  const x1 = 55 + (h >>> 3) % 30
  const y1 = 15 + (h >>> 6) % 30
  const x2 = 15 + (h >>> 11) % 30
  const y2 = 60 + (h >>> 13) % 30
  return `radial-gradient(circle at ${x1}% ${y1}%, rgb(255 255 255 / 0.16) 0 30%, transparent 30.5%), radial-gradient(circle at ${x2}% ${y2}%, rgb(0 0 0 / 0.18) 0 22%, transparent 22.5%), linear-gradient(${angle}deg, hsl(${hue} 55% 46%), hsl(${hue2} 60% 26%))`
}
