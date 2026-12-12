export interface Listen {
  listenedMs: number
  lastMs: number | null
  counted: boolean
}

export function newListen(): Listen {
  return { listenedMs: 0, lastMs: null, counted: false }
}

export function listenTick(listen: Listen, positionMs: number, durationMs: number): { listen: Listen, record: boolean } {
  const listenedMs = listen.listenedMs + (listen.lastMs === null ? 0 : Math.max(0, positionMs - listen.lastMs))
  const threshold = durationMs > 0 ? Math.min(30000, durationMs / 2) : 30000
  const record = !listen.counted && listenedMs >= threshold
  return { listen: { listenedMs, lastMs: positionMs, counted: listen.counted || record }, record }
}
