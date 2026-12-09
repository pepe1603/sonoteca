import { createError, defineEventHandler, getCookie, getRequestURL } from 'h3'
import { SESSION_COOKIE, verifySession } from '../utils/auth'

let warned = false

export default defineEventHandler((event) => {
  const path = getRequestURL(event).pathname
  if (!path.startsWith('/api/')) return

  if (!process.env.APP_PASSWORD) {
    if (process.env.NODE_ENV === 'production') {
      throw createError({ statusCode: 503, statusMessage: 'APP_PASSWORD not configured' })
    }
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
})
