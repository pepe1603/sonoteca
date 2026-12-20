import { afterEach, describe, expect, it, vi } from 'vitest'
import { joinTabs } from '../app/utils/tabs'

let opened: ReturnType<typeof joinTabs>[] = []
let n = 0
const name = () => `tabs-test-${++n}`

function open(channel: string) {
  const onBlocked = vi.fn()
  const tab = joinTabs(channel, onBlocked, 50)
  opened.push(tab)
  return { ...tab, onBlocked }
}
const delivered = () => new Promise((r) => setTimeout(r, 30))

afterEach(() => {
  opened.forEach((t) => t.close())
  opened = []
})

describe('joinTabs', () => {
  it('la primera pestaña queda activa', async () => {
    expect(await open(name()).ready).toBe(true)
  })
  it('la segunda queda bloqueada y la primera sigue', async () => {
    const channel = name()
    const first = open(channel)
    await first.ready
    expect(await open(channel).ready).toBe(false)
    expect(first.onBlocked).not.toHaveBeenCalled()
  })
  it('dos abiertas a la vez dejan solo una activa', async () => {
    const channel = name()
    const results = await Promise.all([open(channel).ready, open(channel).ready, open(channel).ready])
    expect(results.filter(Boolean)).toHaveLength(1)
  })
  it('take bloquea a la activa, y al recargar la nueva queda activa', async () => {
    const channel = name()
    const first = open(channel)
    await first.ready
    const second = open(channel)
    await second.ready
    second.take()
    await delivered()
    expect(first.onBlocked).toHaveBeenCalledTimes(1)
    second.close()
    expect(await open(channel).ready).toBe(true)
  })
})
