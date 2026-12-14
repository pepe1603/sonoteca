<script setup lang="ts">
import { CircleAlert, CircleCheck, TriangleAlert, X } from 'lucide-vue-next'
import type { Toast } from '../composables/useToast'

const { toasts, hold, arm, dismiss } = useToast()
const KIND = {
  success: { icon: CircleCheck, color: 'text-success' },
  warning: { icon: TriangleAlert, color: 'text-warning' },
  error: { icon: CircleAlert, color: 'text-error' },
}

function retry(t: Toast) {
  dismiss(t.id)
  t.retry!()
}
</script>

<template>
  <div aria-live="polite" class="pointer-events-none fixed inset-x-3 top-[calc(3.5rem+env(safe-area-inset-top))] z-30 flex flex-col gap-2 lg:left-auto lg:right-8 lg:w-80">
    <div v-for="t in toasts" :key="t.id" :role="t.type === 'error' ? 'alert' : undefined" class="glass pointer-events-auto flex items-start gap-2 rounded-xl border border-line bg-modal p-3 text-sm text-fg shadow-lg" @mouseenter="hold(t)" @mouseleave="arm(t)" @focusin="hold(t)" @focusout="arm(t)">
      <component :is="KIND[t.type].icon" :size="18" :stroke-width="2" class="mt-0.5 shrink-0" :class="KIND[t.type].color" aria-hidden="true" />
      <div class="min-w-0 flex-1 break-words">
        <p>{{ t.text }}</p>
        <button v-if="t.retry" type="button" class="btn mt-2 !py-1" @click="retry(t)">Reintentar</button>
      </div>
      <button type="button" class="icon-btn !size-6 shrink-0" aria-label="Cerrar aviso" @click="dismiss(t.id)"><X :size="16" :stroke-width="2" aria-hidden="true" /></button>
    </div>
  </div>
</template>
