const authed = ref<boolean | null>(null)

const MESSAGES: Record<number, string> = {
  401: 'Contraseña incorrecta',
  429: 'Demasiados intentos, espera un minuto',
  503: 'Servidor sin contraseña configurada',
}

function statusOf(e: any): number | undefined {
  return e?.statusCode ?? e?.status ?? e?.response?.status
}

export function useAuth() {
  async function check() {
    try {
      await $fetch('/api/auth/me')
      authed.value = true
    } catch (e) {
      if (statusOf(e) === 401 || authed.value === null) authed.value = false
    }
  }

  async function login(password: string): Promise<string> {
    try {
      await $fetch('/api/auth/login', { method: 'POST', body: { password } })
      authed.value = true
      return ''
    } catch (e) {
      return MESSAGES[statusOf(e) ?? 0] ?? 'No se pudo iniciar sesión'
    }
  }

  async function logout() {
    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
    } catch (e) {
      if (statusOf(e) !== 401) throw e
    }
    authed.value = false
  }

  function expire(e: unknown) {
    if (statusOf(e) === 401) authed.value = false
  }

  return { authed, check, login, logout, expire }
}
