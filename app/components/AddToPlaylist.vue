<script setup lang="ts">
import type { PlayerSong } from '../composables/usePlayer'

interface Playlist { id: string, name: string, songCount: number }

const props = defineProps<{ song: PlayerSong }>()
defineEmits<{ close: [] }>()

const auth = useAuth()
const dialog = ref<HTMLDialogElement | null>(null)
const playlists = ref<Playlist[]>([])
const loading = ref(true)
const busy = ref(false)
const loadError = ref('')
const error = ref('')
const status = ref('')
const name = ref('')

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    playlists.value = await $fetch<Playlist[]>('/api/playlists')
  } catch (e) {
    auth.expire(e)
    loadError.value = 'No se pudieron cargar las playlists.'
  } finally {
    loading.value = false
  }
}

async function run(action: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  status.value = ''
  try {
    await action()
  } catch (e) {
    auth.expire(e)
    error.value = 'No se pudo añadir la canción.'
  } finally {
    busy.value = false
  }
}

async function addTo(p: Playlist) {
  await $fetch(`/api/playlists/${p.id}/songs`, { method: 'POST', body: { songId: props.song.id } })
  p.songCount++
  status.value = `Añadida a ${p.name}.`
}

function createAndAdd() {
  if (!name.value.trim()) return
  run(async () => {
    const created = await $fetch<Playlist>('/api/playlists', { method: 'POST', body: { name: name.value } })
    playlists.value.push({ id: created.id, name: created.name, songCount: 0 })
    name.value = ''
    await addTo(playlists.value[playlists.value.length - 1]!)
  })
}

onMounted(() => {
  dialog.value?.showModal()
  load()
})
</script>

<template>
  <dialog ref="dialog" aria-labelledby="add-title" @close="$emit('close')">
    <h2 id="add-title">Añadir «{{ song.title }}» a playlist</h2>
    <p v-if="loadError" role="alert" class="msg err">
      {{ loadError }} <button type="button" @click="load">Reintentar</button>
    </p>
    <p v-else-if="loading" class="msg">Cargando…</p>
    <p v-else-if="!playlists.length" class="msg">No hay playlists.</p>
    <ul v-else class="list">
      <li v-for="p in playlists" :key="p.id">
        <button type="button" class="row" :aria-label="`Añadir a ${p.name}`" @click="run(() => addTo(p))">
          <span class="t"><strong>{{ p.name }}</strong></span>
          <small>{{ p.songCount }} {{ p.songCount === 1 ? 'canción' : 'canciones' }}</small>
        </button>
      </li>
    </ul>
    <form class="form" @submit.prevent="createAndAdd">
      <input v-model="name" required placeholder="Nueva playlist" aria-label="Nombre de la nueva playlist">
      <button type="submit" :disabled="busy" aria-label="Crear playlist y añadir">Crear y añadir</button>
    </form>
    <p v-if="error" role="alert" class="msg err">{{ error }}</p>
    <p role="status" class="msg">{{ status }}</p>
    <form method="dialog" class="form">
      <button type="submit">Cerrar</button>
    </form>
  </dialog>
</template>
