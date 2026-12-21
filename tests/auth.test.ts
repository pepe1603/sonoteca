import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, createRouter, defineEventHandler, toWebHandler } from 'h3'
import { signSession, verifySession, resetLoginLimiter, sessionCookieOptions } from '../server/utils/auth'
import loginHandler from '../server/api/auth/login.post'
import logoutHandler from '../server/api/auth/logout.post'
import meHandler from '../server/api/auth/me.get'
import passwordHandler from '../server/api/auth/password.post'
import authMiddleware from '../server/middleware/auth'
import { migrateTestDb } from './helpers'
import { settingsRepository } from '../server/repositories'

const DAY = 86_400_000
const app = createApp()
app.use(authMiddleware)
app.use(
  createRouter()
    .post('/api/auth/login', loginHandler)
    .post('/api/auth/logout', logoutHandler)
    .get('/api/auth/me', meHandler)
    .post('/api/auth/password', passwordHandler)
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

const changePassword = (body: unknown, cookie?: string) =>
  handle(new Request('http://x/api/auth/password', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '2.2.2.2', ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  }))
const cookieOf = (res: Response) => res.headers.get('set-cookie')!.split(';')[0]!

const env = { ...process.env }
beforeAll(migrateTestDb)
beforeEach(() => {
  settingsRepository.deleteSetting('password_hash')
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
    expect(await me.json()).toEqual({ authenticated: true, mustChange: true })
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
    settingsRepository.setSetting('password_hash', 'x')
    expect((await get('/api/songs', `session=${signSession()}`)).status).toBe(200)
    expect((await get('/api/songs', 'session=xx')).status).toBe(401)
  })
  it('login es libre', async () => {
    expect((await login({ password: 'nope' })).status).toBe(401)
  })
  it('sin APP_PASSWORD en production usa la contrasena inicial cambiame', async () => {
    delete process.env.APP_PASSWORD
    process.env.NODE_ENV = 'production'
    expect((await get('/api/songs')).status).toBe(401)
    expect((await login({ password: 'cambiame' })).status).toBe(200)
  })
  it('sin APP_PASSWORD: dev libre, salvo que ya haya contrasena guardada', async () => {
    delete process.env.APP_PASSWORD
    expect((await get('/api/songs')).status).toBe(200)
    settingsRepository.setSetting('password_hash', 'x')
    expect((await get('/api/songs')).status).toBe(401)
  })
  it('mientras la contrasena es la inicial solo se permiten las rutas de auth', async () => {
    const cookie = cookieOf(await login({ password: 'secret-pw' }))
    expect((await get('/api/songs', cookie)).status).toBe(403)
    expect((await get('/api/auth/me', cookie)).status).toBe(200)
  })
  it('el secreto de sesion se genera y se guarda si no hay SESSION_SECRET', () => {
    delete process.env.SESSION_SECRET
    expect(verifySession(signSession())).toBe(true)
    expect(settingsRepository.getSetting('session_secret')).toMatch(/^[0-9a-f]{64}$/)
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

describe('cambio de contrasena', () => {
  const first = async () => cookieOf(await login({ password: 'secret-pw' }))

  it('rechaza sin sesion, con la actual incorrecta y con una nueva invalida', async () => {
    const cookie = await first()
    expect((await changePassword({ current: 'secret-pw', next: 'unaclavelarga' })).status).toBe(401)
    expect((await changePassword({ current: 'mal', next: 'unaclavelarga' }, cookie)).status).toBe(401)
    for (const next of ['corta', 'secret-pw', 'x'.repeat(200), 5]) {
      expect((await changePassword({ current: 'secret-pw', next }, cookie)).status, String(next)).toBe(400)
    }
    expect((await changePassword({ current: 5, next: 'unaclavelarga' }, cookie)).status).toBe(400)
  })

  it('guarda la nueva, mantiene esta sesion y cierra las demas', async () => {
    const old = await first()
    const other = cookieOf(await login({ password: 'secret-pw' }))
    const res = await changePassword({ current: 'secret-pw', next: 'unaclavelarga' }, old)
    expect(res.status).toBe(200)
    const fresh = cookieOf(res)
    expect((await get('/api/songs', fresh)).status).toBe(200)
    expect((await get('/api/songs', old)).status).toBe(401)
    expect((await get('/api/songs', other)).status).toBe(401)
    expect((await login({ password: 'secret-pw' })).status).toBe(401)
    const again = await login({ password: 'unaclavelarga' })
    expect(again.status).toBe(200)
    expect(await again.json()).toEqual({ authenticated: true, mustChange: false })
    expect(await (await get('/api/auth/me', fresh)).json()).toEqual({ authenticated: true, mustChange: false })
  })

  it('la contrasena guardada no es el texto plano', async () => {
    await changePassword({ current: 'secret-pw', next: 'unaclavelarga' }, await first())
    expect(settingsRepository.getSetting('password_hash')).not.toContain('unaclavelarga')
  })

  it('los intentos con la actual incorrecta cuentan para el limite', async () => {
    const cookie = await first()
    for (let i = 0; i < 5; i++) await changePassword({ current: 'mal', next: 'unaclavelarga' }, cookie)
    expect((await changePassword({ current: 'secret-pw', next: 'unaclavelarga' }, cookie)).status).toBe(429)
  })
})

describe('DEMO_MODE', () => {
  const write = (method: string, path: string) => handle(new Request(`http://x${path}`, { method }))
  beforeEach(() => { vi.stubEnv('DEMO_MODE', '1') })
  afterEach(() => { vi.unstubAllEnvs() })

  it('lets anonymous visitors read and reports demo', async () => {
    expect((await get('/api/songs')).status).toBe(200)
    expect(await (await get('/api/auth/me')).json()).toMatchObject({ authenticated: true, mustChange: false, demo: true })
  })

  it('rejects writes except playback and history', async () => {
    for (const [m, p] of [['DELETE', '/api/audio/1'], ['POST', '/api/scan'], ['POST', '/api/auth/password'], ['POST', '/api/auth/login'], ['PATCH', '/api/songs/1']] as const) {
      expect((await write(m, p)).status, `${m} ${p}`).toBe(403)
    }
    for (const [m, p] of [['POST', '/api/playback'], ['POST', '/api/history'], ['PATCH', '/api/history/3']] as const) {
      expect((await write(m, p)).status, `${m} ${p}`).not.toBe(403)
    }
  })
})
