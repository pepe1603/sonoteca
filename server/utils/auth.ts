import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { CookieSerializeOptions } from 'cookie-es'
import { settingsRepository } from '../repositories'

export const SESSION_COOKIE = 'session'
const SESSION_MS = 30 * 86_400_000
const MAX_FAILS = 5
const WINDOW_MS = 60_000

export const INITIAL_PASSWORD = 'cambiame'

// Without SESSION_SECRET a random secret is generated once and kept in the database, so restarts keep sessions.
let storedSecret: string | undefined
function secret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET
  if (!storedSecret) {
    storedSecret = settingsRepository.getSetting('session_secret')
    if (!storedSecret) settingsRepository.setSetting('session_secret', storedSecret = randomBytes(32).toString('hex'))
  }
  return storedSecret
}

const mac = (data: string) => createHmac('sha256', secret()).update(data).digest('hex')

const storedHash = () => settingsRepository.getSetting('password_hash')
export const initialPassword = () => process.env.APP_PASSWORD || INITIAL_PASSWORD
export const mustChangePassword = () => !storedHash()
export const authEnabled = () => process.env.NODE_ENV === 'production' || !!process.env.APP_PASSWORD || !!storedHash()

// Part of the signed session: changing the password invalidates every other session.
const passwordVersion = () => createHash('sha256').update(storedHash() ?? 'initial').digest('hex').slice(0, 12)

const safeEqual = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b)

export function signSession(now = Date.now()): string {
  const payload = `${now + SESSION_MS}.${passwordVersion()}`
  return Buffer.from(`${payload}.${mac(payload)}`).toString('base64url')
}

export function verifySession(token: string | undefined, now = Date.now()): boolean {
  if (!token) return false
  const [exp, version, sig, ...rest] = Buffer.from(token, 'base64url').toString().split('.')
  if (!exp || !version || !sig || rest.length) return false
  if (!safeEqual(Buffer.from(sig), Buffer.from(mac(`${exp}.${version}`)))) return false
  return Number(exp) > now && version === passwordVersion()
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
  const stored = storedHash()
  if (stored) {
    const [salt, hash] = stored.split(':')
    return !!salt && !!hash && safeEqual(scryptSync(input, Buffer.from(salt, 'hex'), 32), Buffer.from(hash, 'hex'))
  }
  const sha = (s: string) => createHash('sha256').update(s).digest()
  return safeEqual(sha(input), sha(initialPassword()))
}

export function setPassword(password: string): void {
  const salt = randomBytes(16)
  settingsRepository.setSetting('password_hash', `${salt.toString('hex')}:${scryptSync(password, salt, 32).toString('hex')}`)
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
