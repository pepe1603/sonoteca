import { createError, defineEventHandler, getRequestIP, readBody, setCookie } from 'h3'
import {
  SESSION_COOKIE, checkPassword, initialPassword, isLoginLimited, recordLoginFailure, sessionCookieOptions, setPassword, signSession,
} from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => null)
  const { current, next } = body ?? {}
  if (typeof current !== 'string' || typeof next !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'current and next are required' })
  }
  const ip = getRequestIP(event, { xForwardedFor: process.env.TRUST_PROXY === '1' }) ?? 'unknown'
  if (isLoginLimited(ip)) {
    throw createError({ statusCode: 429, statusMessage: 'Too many attempts' })
  }
  if (!checkPassword(current)) {
    recordLoginFailure(ip)
    throw createError({ statusCode: 401, statusMessage: 'Invalid password' })
  }
  if (next.length < 8 || next.length > 128 || next === current || next === initialPassword()) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid new password' })
  }
  setPassword(next)
  setCookie(event, SESSION_COOKIE, signSession(), { ...sessionCookieOptions(), maxAge: 30 * 86_400 })
  return { success: true }
})
