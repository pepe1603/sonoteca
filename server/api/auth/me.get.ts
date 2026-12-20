import { createError, defineEventHandler, getCookie } from 'h3'
import { SESSION_COOKIE, authEnabled, mustChangePassword, verifySession } from '../../utils/auth'

export default defineEventHandler((event) => {
  const enabled = authEnabled()
  if (enabled && !verifySession(getCookie(event, SESSION_COOKIE))) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }
  return { authenticated: true, mustChange: enabled && mustChangePassword() }
})
