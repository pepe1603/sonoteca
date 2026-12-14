import { ref } from 'vue'

export interface Toast { id: number, type: 'success' | 'error' | 'warning', text: string, retry?: () => void }

const DURATION = { success: 4000, warning: 8000, error: 0 }
const toasts = ref<Toast[]>([])
const timers = new Map<number, ReturnType<typeof setTimeout>>()
let last = 0

function hold(id: number) {
  clearTimeout(timers.get(id))
  timers.delete(id)
}

function dismiss(id: number) {
  hold(id)
  toasts.value = toasts.value.filter(t => t.id !== id)
}

function arm(t: Toast) {
  hold(t.id)
  if (DURATION[t.type]) timers.set(t.id, setTimeout(() => dismiss(t.id), DURATION[t.type]))
}

function show(type: Toast['type'], text: string, retry?: () => void) {
  toasts.value.filter(t => t.text === text).forEach(t => dismiss(t.id))
  const toast = { id: ++last, type, text, retry }
  toasts.value = [...toasts.value, toast]
  toasts.value.slice(0, -3).forEach(t => dismiss(t.id))
  arm(toast)
}

export function useToast() {
  return {
    toasts,
    hold: (t: Toast) => hold(t.id),
    arm,
    dismiss,
    clear: () => toasts.value.forEach(t => dismiss(t.id)),
    success: (text: string) => show('success', text),
    warning: (text: string, retry?: () => void) => show('warning', text, retry),
    error: (text: string, retry?: () => void) => show('error', text, retry),
  }
}
