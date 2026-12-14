<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next'
import type { PlayerSong } from '../composables/usePlayer'

const props = defineProps<{ song: PlayerSong }>()
const emit = defineEmits<{ close: [] }>()

const auth = useAuth()
const toast = useToast()
const player = usePlayer()
const { removed } = useSongMenu()
const dialog = ref<HTMLDialogElement | null>(null)
const paths = ref<string[]>([])
const busy = ref(false)
const error = ref('')
const url = `/api/audio/${encodeURIComponent(props.song.audioFileId)}`
const MESSAGES: Record<number, string> = {
  403: 'El archivo está fuera de tus carpetas de música (LIBRARY_ROOTS).',
  409: 'Hay un escaneo en curso.',
  422: 'No se puede acceder a algún archivo. Comprueba que el disco esté conectado.',
}

async function load() {
  error.value = ''
  try {
    paths.value = (await $fetch<{ paths: string[] }>(url)).paths
  } catch (e) {
    auth.expire(e)
    error.value = 'No se pudieron consultar los archivos.'
  }
}

async function remove(fromDisk: boolean) {
  busy.value = true
  error.value = ''
  try {
    const { audioFileIds } = await $fetch<{ audioFileIds: string[] }>(url, { method: 'DELETE', body: { fromDisk } })
    player.forget(audioFileIds)
    removed.value = audioFileIds
    toast.success(fromDisk ? `«${props.song.title}» eliminada del disco.` : `«${props.song.title}» quitada de la biblioteca.`)
    dialog.value?.close()
  } catch (e) {
    auth.expire(e)
    error.value = MESSAGES[(e as { statusCode?: number }).statusCode ?? 0] ?? 'No se pudo eliminar.'
  } finally {
    busy.value = false
  }
}

onMounted(() => {
  dialog.value?.showModal()
  load()
})
</script>

<template>
  <dialog ref="dialog" class="sheet" aria-labelledby="delete-title" aria-describedby="delete-text" @close="emit('close')" @cancel="busy && $event.preventDefault()">
    <h2 id="delete-title">¿Eliminar «{{ song.title }}»?</h2>
    <div id="delete-text" class="px-4 text-sm text-fg-2">
      <p>«Quitar de la biblioteca» conserva los archivos. «Eliminar del disco» los borra para siempre.</p>
      <ul class="mt-2 text-xs">
        <li v-for="p in paths" :key="p" class="break-all">{{ p }}</li>
      </ul>
    </div>
    <p v-if="error" role="alert" class="msg err">{{ error }}</p>
    <div class="form justify-end">
      <button type="button" class="btn" autofocus :disabled="busy" @click="dialog?.close()">Cancelar</button>
      <button type="button" class="btn" :disabled="busy || !paths.length" @click="remove(false)">Quitar de la biblioteca</button>
      <button type="button" class="btn text-error" :disabled="busy || !paths.length" @click="remove(true)">
        <Trash2 :size="16" :stroke-width="1.75" aria-hidden="true" /> Eliminar del disco
      </button>
    </div>
  </dialog>
</template>
