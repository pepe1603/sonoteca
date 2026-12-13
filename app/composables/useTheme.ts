const theme = ref<'light' | 'dark'>('dark')

export function useTheme() {
  function init() {
    theme.value = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
  }
  function toggle() {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme.value
    try {
      localStorage.setItem('theme', theme.value)
    } catch {}
  }
  return { theme, init, toggle }
}
