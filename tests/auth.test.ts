import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, createRouter, defineEventHandler, toWebHandler } from 'h3'
import { signSession, verifySession, resetLoginLimiter, sessionCookieOptions } from '../server/utils/auth'
import loginHandler from '../server/api/auth/login.post'
import logoutHandler from '../server/api/auth/logout.post'
import meHandler from '../server/api/auth/me.get'
import authMiddleware from '../server/middleware/auth'

const DAY = 86_400_000
const app = createApp()
app.use(authMiddleware)
app.use(
  createRouter()
    .post('/api/auth/login', loginHandler)
    .post('/api/auth/logout', logoutHandler)
    .get('/api/auth/me', meHandler)
    .get('/api/songs', defineEventHandler(() => ({ ok: true }))),
)
const handle = toWebHandler(app)

const login = (body: unknown, ip = '1.1.1.1') =>
  handle(new Request('http://x/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body),
  }))
const get = (path: string, cookie?: string) =>
  handle(new Request(`http://x${path}`, { headers: cookie ? { cookie } : {} }))

const env = { ...process.env }
beforeEach(() => {
  process.env.APP_PASSWORD = 'secret-pw'
  process.env.NODE_ENV = 'test'
  process.env.TRUST_PROXY = '1'
  resetLoginLimiter()
})
afterEach(() => {
  process.env = { ...env }
})

describe('sesion firmada', () => {
  it('token valido', () => {
    expect(verifySession(signSession())).toBe(true)
  })
  it('token manipulado', () => {
    const t = signSession()
    const [exp, mac] = Buffer.from(t, 'base64url').toString().split('.')
    const forged = Buffer.from(`${Number(exp) + DAY}.${mac}`).toString('base64url')
    expect(verifySession(forged)).toBe(false)
    expect(verifySession('basura')).toBe(false)
    expect(verifySession('')).toBe(false)
  })
  it('token expirado', () => {
    const t = signSession(Date.now() - 31 * DAY)
    expect(verifySession(t)).toBe(false)
    expect(verifySession(signSession(Date.now() - 29 * DAY))).toBe(true)
  })
})

describe('login', () => {
  it('ok devuelve cookie httpOnly que abre /api/me', async () => {
    const res = await login({ password: 'secret-pw' })
    expect(res.status).toBe(200)
    const setCookie = res.headers.get('set-cookie')!
    expect(setCookie).toMatch(/^session=/)
    expect(setCookie).toMatch(/HttpOnly/i)
    expect(setCookie).toMatch(/SameSite=Lax/i)
    expect(setCookie).toMatch(/Path=\//)
    const me = await get('/api/auth/me', setCookie.split(';')[0])
    expect(me.status).toBe(200)
    expect(await me.json()).toEqual({ authenticated: true })
  })
  it('401 con password incorrecta', async () => {
    expect((await login({ password: 'nope' })).status).toBe(401)
  })
  it('400 sin string', async () => {
    expect((await login({})).status).toBe(400)
    expect((await login({ password: 123 })).status).toBe(400)
  })
  it('429 tras 5 fallos por IP, otra IP no afectada', async () => {
    for (let i = 0; i < 5; i++) expect((await login({ password: 'x' }, '9.9.9.9')).status).toBe(401)
    expect((await login({ password: 'x' }, '9.9.9.9')).status).toBe(429)
    expect((await login({ password: 'secret-pw' }, '9.9.9.9')).status).toBe(429)
    expect((await login({ password: 'secret-pw' }, '8.8.8.8')).status).toBe(200)
  })
  it('sin TRUST_PROXY no se elude el limite cambiando X-Forwarded-For', async () => {
    delete process.env.TRUST_PROXY
    for (let i = 0; i < 5; i++) await login({ password: 'x' }, `7.7.7.${i}`)
    expect((await login({ password: 'x' }, '6.6.6.6')).status).toBe(429)
  })
  it('logout borra la cookie', async () => {
    const res = await handle(new Request('http://x/api/auth/logout', {
      method: 'POST',
      headers: { cookie: `session=${signSession()}` },
    }))
    expect(res.status).toBe(200)
    expect(res.headers.get('set-cookie')).toMatch(/^session=;|Max-Age=0|Expires=Thu, 01 Jan 1970/i)
  })
})

describe('middleware', () => {
  it('sin cookie 401', async () => {
    expect((await get('/api/songs')).status).toBe(401)
    expect((await get('/api/auth/me')).status).toBe(401)
  })
  it('con cookie valida pasa; invalida 401', async () => {
    expect((await get('/api/songs', `session=${signSession()}`)).status).toBe(200)
    expect((await get('/api/songs', 'session=xx')).status).toBe(401)
  })
  it('login es libre', async () => {
    expect((await login({ password: 'nope' })).status).toBe(401)
  })
  it('sin APP_PASSWORD: production 503', async () => {
    delete process.env.APP_PASSWORD
    process.env.NODE_ENV = 'production'
    const res = await get('/api/songs', `session=${signSession()}`)
    expect(res.status).toBe(503)
    expect((await get('/api/auth/login')).status).toBe(503)
  })
  it('sin APP_PASSWORD: dev libre', async () => {
    delete process.env.APP_PASSWORD
    expect((await get('/api/songs')).status).toBe(200)
  })
})

describe('cookie de sesion', () => {
  it.each([
    ['production', undefined, true],
    ['production', 'false', false],
    ['production', 'no', true],
    ['development', undefined, false],
  ])('NODE_ENV=%s COOKIE_SECURE=%s → secure %s', (env, flag, secure) => {
    vi.stubEnv('NODE_ENV', env)
    if (flag !== undefined) vi.stubEnv('COOKIE_SECURE', flag)
    expect(sessionCookieOptions().secure).toBe(secure)
    vi.unstubAllEnvs()
  })
})
