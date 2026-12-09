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
