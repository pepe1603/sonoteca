import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { CookieSerializeOptions } from 'cookie-es'

export const SESSION_COOKIE = 'session'
const SESSION_MS = 30 * 86_400_000
const MAX_FAILS = 5
const WINDOW_MS = 60_000

// Without SESSION_SECRET a random secret is generated at boot, so all sessions are invalidated on restart.
const secret = process.env.SESSION_SECRET ?? randomBytes(32).toString('hex')

const mac = (data: string) => createHmac('sha256', secret).update(data).digest('hex')

const safeEqual = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b)

export function signSession(now = Date.now()): string {
  const exp = String(now + SESSION_MS)
  return Buffer.from(`${exp}.${mac(exp)}`).toString('base64url')
}

export function verifySession(token: string | undefined, now = Date.now()): boolean {
  if (!token) return false
  const [exp, sig, ...rest] = Buffer.from(token, 'base64url').toString().split('.')
  if (!exp || !sig || rest.length) return false
  if (!safeEqual(Buffer.from(sig), Buffer.from(mac(exp)))) return false
  return Number(exp) > now
}

export function sessionCookieOptions(): CookieSerializeOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== 'false',
  }
}

export function checkPassword(input: string): boolean {
  const expected = process.env.APP_PASSWORD ?? ''
  const hash = (s: string) => createHash('sha256').update(s).digest()
  return safeEqual(hash(input), hash(expected))
}

const fails = new Map<string, number[]>()

const recent = (ip: string) => {
  const list = (fails.get(ip) ?? []).filter((t) => t > Date.now() - WINDOW_MS)
  fails.set(ip, list)
  return list
}

export const isLoginLimited = (ip: string) => recent(ip).length >= MAX_FAILS
export const recordLoginFailure = (ip: string) => recent(ip).push(Date.now())
export const resetLoginLimiter = () => fails.clear()
