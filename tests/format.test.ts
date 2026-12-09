import { describe, expect, it } from 'vitest'
import { formatDuration } from '../app/utils/format'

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
