import { createError, defineEventHandler, getCookie, getRequestURL } from 'h3'
import { SESSION_COOKIE, authEnabled, mustChangePassword, verifySession } from '../utils/auth'

let warned = false

// DEMO_MODE=1: public read-only instance. No login; only playback state and history may be written.
const DEMO_WRITABLE = /^\/api\/(playback|history)(\/[^/]+)?$/

export default defineEventHandler((event) => {
  const path = getRequestURL(event).pathname
  if (!path.startsWith('/api/')) return

  if (process.env.DEMO_MODE === '1') {
    const read = event.method === 'GET' || event.method === 'HEAD'
    if (!read && !DEMO_WRITABLE.test(path)) {
      throw createError({ statusCode: 403, statusMessage: 'Demo mode: read only' })
    }
    return
  }

  if (!authEnabled()) {
    if (!warned) {
      warned = true
      console.warn('APP_PASSWORD not set: authentication disabled (development only)')
    }
    return
  }

  if (path === '/api/auth/login') return
  if (!verifySession(getCookie(event, SESSION_COOKIE))) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }
  if (mustChangePassword() && !path.startsWith('/api/auth/')) {
    throw createError({ statusCode: 403, statusMessage: 'Password change required' })
  }
})
