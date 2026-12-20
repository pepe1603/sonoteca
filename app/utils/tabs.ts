// BroadcastChannel and not Web Locks: locks need HTTPS and the app may be served over plain HTTP.
// shortcut: a background tab frozen longer than `wait` does not answer and two tabs stay active; use Web Locks once HTTPS is required.
export function joinTabs(channelName: string, onBlocked: () => void, wait = 250) {
  const channel = new BroadcastChannel(channelName)
  const id = `${Date.now()}-${Math.random()}`
  let state: 'pending' | 'active' | 'blocked' = 'pending'
  let settle: (active: boolean) => void
  const ready = new Promise<boolean>((resolve) => { settle = resolve })

  function block() {
    const was = state
    state = 'blocked'
    if (was === 'pending') settle(false)
    if (was === 'active') onBlocked()
  }

  channel.onmessage = ({ data }) => {
    if (data.type === 'take') block()
    else if (state === 'active' && data.type === 'hello') channel.postMessage({ type: 'busy' })
    else if (state !== 'pending') return
    else if (data.type === 'busy' || data.id < id) block()
    else if (data.type === 'hello') channel.postMessage({ type: 'wait', id })
  }
  channel.postMessage({ type: 'hello', id })
  setTimeout(() => {
    if (state !== 'pending') return
    state = 'active'
    settle(true)
  }, wait)

  return { ready, take: () => channel.postMessage({ type: 'take' }), close: () => channel.close() }
}
