export type RepeatMode = 'off' | 'all' | 'one'

interface Item { audioFileId: string }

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
  if (o.auto && repeatMode === 'one' && list.some(s => s.audioFileId === currentId)) return currentId
  if (o.shuffle) {
    const others = list.filter(s => s.audioFileId !== currentId)
    if (!others.length) return list[0]!.audioFileId
    const fresh = others.filter(s => !o.history.includes(s.audioFileId))
    if (!fresh.length && o.auto && repeatMode === 'off') return null
    const pool = fresh.length ? fresh : others
    return pool[Math.min(pool.length - 1, Math.floor(o.rand() * pool.length))]!.audioFileId
  }
  const i = list.findIndex(s => s.audioFileId === currentId)
  if (i + 1 < list.length) return list[i + 1]!.audioFileId
  return repeatMode === 'all' ? list[0]!.audioFileId : null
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
  const i = o.list.findIndex(s => s.audioFileId === o.currentId)
  return i > 0 ? { id: o.list[i - 1]!.audioFileId } : { restart: true }
}
