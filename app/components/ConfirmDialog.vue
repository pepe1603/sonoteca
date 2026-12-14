<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next'
import type { Component } from 'vue'

defineProps<{ title: string, text: string, confirmLabel: string, icon?: Component }>()
const emit = defineEmits<{ confirm: [], close: [] }>()
const dialog = ref<HTMLDialogElement | null>(null)
const id = useId()

function accept() {
  dialog.value?.close()
  emit('confirm')
}

onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="sheet" :aria-labelledby="`${id}-title`" :aria-describedby="`${id}-text`" @close="emit('close')">
    <h2 :id="`${id}-title`">{{ title }}</h2>
    <p :id="`${id}-text`" class="px-4 text-sm break-words text-fg-2">{{ text }}</p>
    <div class="form justify-end">
      <button type="button" class="btn" autofocus @click="dialog?.close()">Cancelar</button>
      <button type="button" class="btn btn-accent" @click="accept">
        <component :is="icon ?? Trash2" :size="16" :stroke-width="1.75" aria-hidden="true" /> {{ confirmLabel }}
      </button>
    </div>
  </dialog>
</template>
