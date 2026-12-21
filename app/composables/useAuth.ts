const authed = ref<boolean | null>(null)
const mustChange = ref(false)
const demo = ref(false)

const MESSAGES: Record<number, string> = {
  401: 'Contraseña incorrecta',
  429: 'Demasiados intentos, espera un minuto',
}

const CHANGE_MESSAGES: Record<number, string> = {
  400: 'La nueva contraseña debe tener de 8 a 128 caracteres y ser distinta de la actual y de la inicial.',
  401: 'La contraseña actual no es correcta.',
  429: 'Demasiados intentos, espera un minuto.',
}

function statusOf(e: any): number | undefined {
  return e?.statusCode ?? e?.status ?? e?.response?.status
}

export function useAuth() {
  async function check() {
    try {
      const me = await $fetch<{ mustChange?: boolean, demo?: boolean }>('/api/auth/me')
      mustChange.value = !!me.mustChange
      demo.value = !!me.demo
      authed.value = true
    } catch (e) {
      if (statusOf(e) === 401 || authed.value === null) authed.value = false
    }
  }

  async function login(password: string): Promise<string> {
    try {
      mustChange.value = !!(await $fetch<{ mustChange?: boolean }>('/api/auth/login', { method: 'POST', body: { password } })).mustChange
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

  async function changePassword(current: string, next: string): Promise<string> {
    try {
      await $fetch('/api/auth/password', { method: 'POST', body: { current, next } })
      mustChange.value = false
      return ''
    } catch (e) {
      return CHANGE_MESSAGES[statusOf(e) ?? 0] ?? 'No se pudo cambiar la contraseña.'
    }
  }

  function expire(e: unknown) {
    if (statusOf(e) === 401) authed.value = false
  }

  return { authed, mustChange, demo, check, login, logout, changePassword, expire }
}
