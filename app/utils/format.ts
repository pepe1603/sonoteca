export function formatDuration(ms: number | null | undefined): string {
  if (!ms || ms < 0 || !Number.isFinite(ms)) return '0:00'
  const total = Math.floor(ms / 1000)
  const s = String(total % 60).padStart(2, '0')
  const h = Math.floor(total / 3600)
  const m = Math.floor(total / 60) % 60
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

export function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB']
  let n = Math.max(0, bytes)
  let i = 0
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024
    i++
  }
  return `${i ? Number(n.toFixed(1)) : Math.round(n)} ${units[i]}`
}
