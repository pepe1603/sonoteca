import { createError, defineEventHandler, getCookie } from 'h3'
import { SESSION_COOKIE, verifySession } from '../../utils/auth'

export default defineEventHandler((event) => {
  if (process.env.APP_PASSWORD && !verifySession(getCookie(event, SESSION_COOKIE))) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }
  return { authenticated: true }
})
