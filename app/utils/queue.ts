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

interface Order {
  list: Item[]
  shuffle: boolean
  repeatMode: RepeatMode
  history: string[]
  auto: boolean
  rank: (key: string) => number
}

export function remember(history: string[], key: string): string[] {
  return [...history, key].slice(-500)
}

export function insertNext<T extends Item>(list: T[], current: T, song: T, entryId: string): T[] {
  const copy = { ...song, entryId }
  const i = list.findIndex(s => keyOf(s) === currentKey(list, current))
  if (i < 0) return [current, copy, ...list]
  return [...list.slice(0, i + 1), copy, ...list.slice(i + 1)]
}

export function removeKey<T extends Item>(list: T[], key: string): T[] {
  return list.filter(s => keyOf(s) !== key)
}

export function reshuffle(ranks: Map<string, number>, played: string[]) {
  for (const [key, rank] of ranks) if (rank >= 0 || played.includes(key)) ranks.delete(key)
}

export function upcoming(o: Order & { current: Item }): string[] {
  let { history } = o
  let currentId = currentKey(o.list, o.current)!
  let playing = keyOf(o.current)
  const seen = new Set([currentId])
  const ids: string[] = []
  for (;;) {
    const id = pickNext({ ...o, currentId, history })
    if (!id || seen.has(id)) return ids
    seen.add(id)
    ids.push(id)
    history = remember(history, playing)
    currentId = playing = id
  }
}

export function pickNext(o: Order & { currentId: string | null }): string | null {
  const { list, currentId, repeatMode } = o
  if (!list.length) return null
  if (o.auto && repeatMode === 'one' && list.some(s => keyOf(s) === currentId)) return currentId
  if (o.shuffle) {
    const others = list.filter(s => keyOf(s) !== currentId)
    if (!others.length) return o.auto && repeatMode === 'off' ? null : keyOf(list[0]!)
    const last = new Map(o.history.map((k, i) => [k, i]))
    const age = (k: string) => last.get(k) ?? -1
    const best = others.map(keyOf).reduce((a, b) => (age(b) - age(a) || o.rank(b) - o.rank(a)) < 0 ? b : a)
    return o.auto && repeatMode === 'off' && last.has(best) ? null : best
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

export function pickStart<T extends Item>(list: T[], random: boolean, rand = Math.random): T | undefined {
  const playable = list.filter(s => s.audioFileId)
  return playable[random ? Math.floor(rand() * playable.length) : 0]
}
