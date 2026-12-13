import { createError, defineEventHandler, getRequestIP, readBody, setCookie } from 'h3'
import {
  SESSION_COOKIE, checkPassword, isLoginLimited, recordLoginFailure, sessionCookieOptions, signSession,
} from '../../utils/auth'

export default defineEventHandler(async (event) => {
  if (!process.env.APP_PASSWORD) {
    throw createError({ statusCode: 503, statusMessage: 'APP_PASSWORD not configured' })
  }
  const body = await readBody(event).catch(() => null)
  if (typeof body?.password !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'Password is required' })
  }
  const ip = getRequestIP(event, { xForwardedFor: process.env.TRUST_PROXY === '1' }) ?? 'unknown'
  if (isLoginLimited(ip)) {
    throw createError({ statusCode: 429, statusMessage: 'Too many attempts' })
  }
  if (!checkPassword(body.password)) {
    recordLoginFailure(ip)
    throw createError({ statusCode: 401, statusMessage: 'Invalid password' })
  }
  setCookie(event, SESSION_COOKIE, signSession(), { ...sessionCookieOptions(), maxAge: 30 * 86_400 })
  return { authenticated: true }
})
