import { describe, expect, it } from 'vitest'
import { formatBytes, formatDuration } from '../app/utils/format'

describe('formatDuration', () => {
  it('formats mm:ss', () => {
    expect(formatDuration(0)).toBe('0:00')
    expect(formatDuration(65000)).toBe('1:05')
    expect(formatDuration(59999)).toBe('0:59')
  })
  it('formats hours', () => {
    expect(formatDuration(3723000)).toBe('1:02:03')
  })
  it('handles invalid', () => {
    expect(formatDuration(null)).toBe('0:00')
    expect(formatDuration(NaN)).toBe('0:00')
  })
})

describe('formatBytes', () => {
  it('usa la unidad adecuada', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(900)).toBe('900 B')
    expect(formatBytes(2048)).toBe('2 KB')
    expect(formatBytes(4_194_304)).toBe('4 MB')
    expect(formatBytes(143_000_000)).toBe('136.4 MB')
    expect(formatBytes(5_368_709_120)).toBe('5 GB')
    expect(formatBytes(1_572_864)).toBe('1.5 MB')
  })
})
