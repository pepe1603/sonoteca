import { defineEventHandler, deleteCookie } from 'h3'
import { SESSION_COOKIE, sessionCookieOptions } from '../../utils/auth'

export default defineEventHandler((event) => {
  deleteCookie(event, SESSION_COOKIE, sessionCookieOptions())
  return { authenticated: false }
})
