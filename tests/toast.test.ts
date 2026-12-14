import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useToast } from '../app/composables/useToast'

const toast = useToast()
const texts = () => toast.toasts.value.map(t => t.text)

beforeEach(() => vi.useFakeTimers())
afterEach(() => { toast.clear(); vi.useRealTimers() })

describe('useToast', () => {
  it('exito dura 4s, aviso 8s y error se queda', () => {
    toast.success('a')
    toast.warning('b')
    toast.error('c')
    vi.advanceTimersByTime(4000)
    expect(texts()).toEqual(['b', 'c'])
    vi.advanceTimersByTime(60000)
    expect(texts()).toEqual(['c'])
  })
  it('muestra 3 como maximo y no repite el mismo texto', () => {
    for (const t of ['a', 'b', 'c', 'd', 'c']) toast.error(t)
    expect(texts()).toEqual(['b', 'd', 'c'])
  })
  it('se pausa y vuelve a contar', () => {
    toast.success('a')
    toast.hold(toast.toasts.value[0]!)
    vi.advanceTimersByTime(10000)
    expect(texts()).toEqual(['a'])
    toast.arm(toast.toasts.value[0]!)
    vi.advanceTimersByTime(4000)
    expect(texts()).toEqual([])
  })
})
