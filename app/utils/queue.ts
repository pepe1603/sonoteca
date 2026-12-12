export type RepeatMode = 'off' | 'all' | 'one'

interface Item { audioFileId: string, entryId?: string }

export function keyOf(s: Item): string {
  return s.entryId ?? s.audioFileId
}

export function currentKey(list: Item[], current: Item | null): string | null {
  if (!current) return null
  const found = list.find(s => keyOf(s) === keyOf(current)) ?? list.find(s => s.audioFileId === current.audioFileId)
  return found ? keyOf(found) : current.audioFileId
}

export function pickNext(o: {
  list: Item[]
  currentId: string | null
  shuffle: boolean
  repeatMode: RepeatMode
  history: string[]
  auto: boolean
  rand: () => number
}): string | null {
  const { list, currentId, repeatMode } = o
  if (!list.length) return null
  if (o.auto && repeatMode === 'one' && list.some(s => keyOf(s) === currentId)) return currentId
  if (o.shuffle) {
    const others = list.filter(s => keyOf(s) !== currentId)
    if (!others.length) return keyOf(list[0]!)
    const fresh = others.filter(s => !o.history.includes(keyOf(s)))
    if (!fresh.length && o.auto && repeatMode === 'off') return null
    const pool = fresh.length ? fresh : others
    return keyOf(pool[Math.min(pool.length - 1, Math.floor(o.rand() * pool.length))]!)
  }
  const i = list.findIndex(s => keyOf(s) === currentId)
  if (i + 1 < list.length) return keyOf(list[i + 1]!)
  return repeatMode === 'all' ? keyOf(list[0]!) : null
}

export function pickPrev(o: {
  list: Item[]
  currentId: string | null
  shuffle: boolean
  history: string[]
  positionMs: number
}): { restart: true } | { id: string } {
  if (o.positionMs > 3000) return { restart: true }
  if (o.shuffle) {
    const id = o.history[o.history.length - 1]
    return id ? { id } : { restart: true }
  }
  const i = o.list.findIndex(s => keyOf(s) === o.currentId)
  return i > 0 ? { id: keyOf(o.list[i - 1]!) } : { restart: true }
}
