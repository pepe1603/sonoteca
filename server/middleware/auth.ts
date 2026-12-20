import { createError, defineEventHandler, getCookie, getRequestURL } from 'h3'
import { SESSION_COOKIE, authEnabled, mustChangePassword, verifySession } from '../utils/auth'

let warned = false

export default defineEventHandler((event) => {
  const path = getRequestURL(event).pathname
  if (!path.startsWith('/api/')) return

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
