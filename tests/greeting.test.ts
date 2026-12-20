import { describe, expect, it } from 'vitest'
import { greeting } from '../app/utils/greeting'

describe('greeting', () => {
  it('cambia segun la hora', () => {
    const at = (h: number) => greeting(new Date(2026, 0, 1, h))
    expect(at(3)).toBe('Buenas noches')
    expect(at(6)).toBe('Buenos días')
    expect(at(12)).toBe('Buenos días')
    expect(at(13)).toBe('Buenas tardes')
    expect(at(19)).toBe('Buenas tardes')
    expect(at(20)).toBe('Buenas noches')
  })
})
