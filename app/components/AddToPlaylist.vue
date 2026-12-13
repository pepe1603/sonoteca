<script setup lang="ts">
import { ListMusic, Plus, X } from 'lucide-vue-next'
import type { PlayerSong } from '../composables/usePlayer'
import type { Playlist } from '../composables/usePlaylists'

const props = defineProps<{ song: PlayerSong }>()
defineEmits<{ close: [] }>()

const auth = useAuth()
const dialog = ref<HTMLDialogElement | null>(null)
const { playlists, loadPlaylists } = usePlaylists()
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
    await loadPlaylists()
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
  <dialog ref="dialog" class="sheet" aria-labelledby="add-title" @close="$emit('close')">
    <h2 id="add-title">Añadir «{{ song.title }}» a playlist</h2>
    <p v-if="loadError" role="alert" class="msg err">
      {{ loadError }} <button type="button" class="btn" @click="load">Reintentar</button>
    </p>
    <Skeleton v-else-if="loading" />
    <p v-else-if="!playlists.length" class="msg">No hay playlists.</p>
    <ul v-else class="list">
      <li v-for="p in playlists" :key="p.id">
        <button type="button" class="row" :aria-label="`Añadir a ${p.name}`" @click="run(() => addTo(p))">
          <ListMusic :size="18" :stroke-width="1.75" class="shrink-0 text-accent" aria-hidden="true" />
          <span class="t"><strong>{{ p.name }}</strong></span>
          <span class="meta">{{ p.songCount }} {{ p.songCount === 1 ? 'canción' : 'canciones' }}</span>
        </button>
      </li>
    </ul>
    <form class="form border-t border-line" @submit.prevent="createAndAdd">
      <input v-model="name" class="input !w-auto flex-1" required placeholder="Nueva playlist" aria-label="Nombre de la nueva playlist">
      <button type="submit" class="btn btn-accent" :disabled="busy || loading" aria-label="Crear playlist y añadir">
        <Plus :size="16" :stroke-width="2" aria-hidden="true" /> Crear y añadir
      </button>
    </form>
    <p v-if="error" role="alert" class="msg err">{{ error }}</p>
    <p role="status" class="px-4 text-center text-sm text-success">{{ status }}</p>
    <form method="dialog" class="form justify-end">
      <button type="submit" class="btn">
        <X :size="16" :stroke-width="2" aria-hidden="true" /> Cerrar
      </button>
    </form>
  </dialog>
</template>
