<script setup lang="ts">
import type { PlayerSong } from '../composables/usePlayer'

interface SongInfo { id: string, title: string, artistName: string | null, albumTitle: string | null, albumId: string | null, trackNumber: number | null }

const props = defineProps<{ song: PlayerSong }>()
const emit = defineEmits<{ close: [] }>()

const auth = useAuth()
const toast = useToast()
const player = usePlayer()
const { edited } = useSongMenu()
const dialog = ref<HTMLDialogElement | null>(null)
const title = ref(props.song.title)
const artist = ref(props.song.artistName ?? '')
const album = ref(props.song.albumTitle ?? '')
const track = ref('')
const artistNames = ref<string[]>([])
const albumTitles = ref<string[]>([])
const loaded = ref(false)
const busy = ref(false)
const error = ref('')
const url = `/api/songs/${encodeURIComponent(props.song.id)}`

async function load() {
  try {
    const [info, artists, albums] = await Promise.all([
      $fetch<SongInfo>(url),
      $fetch<{ name: string }[]>('/api/artists'),
      $fetch<{ title: string }[]>('/api/albums'),
    ])
    title.value = info.title
    artist.value = info.artistName ?? ''
    album.value = info.albumTitle ?? ''
    track.value = info.trackNumber?.toString() ?? ''
    artistNames.value = [...new Set(artists.map(a => a.name))].sort()
    albumTitles.value = [...new Set(albums.map(a => a.title))].sort()
    loaded.value = true
  } catch (e) {
    auth.expire(e)
    error.value = 'No se pudo cargar la información de la canción.'
  }
}

async function submit() {
  busy.value = true
  error.value = ''
  try {
    const info = await $fetch<SongInfo>(url, {
      method: 'PATCH',
      body: { title: title.value, artist: artist.value, album: album.value, trackNumber: track.value === '' ? null : Number(track.value) },
    })
    const patch = { id: info.id, title: info.title, artistName: info.artistName ?? '', albumTitle: info.albumTitle, albumId: info.albumId, trackNumber: info.trackNumber }
    player.updateSong(patch)
    edited.value = patch
    toast.success(`«${info.title}» actualizada.`)
    dialog.value?.close()
  } catch (e) {
    auth.expire(e)
    const status = (e as { statusCode?: number }).statusCode
    error.value = status === 400 ? 'Revisa los datos: el título no puede estar vacío y la pista debe ser un número entero de 1 a 999.' : status === 404 ? 'La canción ya no existe.' : 'No se pudo guardar.'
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
  <dialog ref="dialog" class="sheet" aria-labelledby="edit-title" @close="emit('close')" @cancel="busy && $event.preventDefault()">
    <h2 id="edit-title">Editar información</h2>
    <form class="flex flex-col gap-3 px-4 py-3" @submit.prevent="submit">
      <label class="flex flex-col gap-1 text-sm text-fg-2">Título
        <input v-model="title" class="input" required maxlength="300" autofocus :disabled="!loaded">
      </label>
      <label class="flex flex-col gap-1 text-sm text-fg-2">Artista
        <input v-model="artist" class="input" list="edit-artists" maxlength="200" :disabled="!loaded">
        <datalist id="edit-artists"><option v-for="n in artistNames" :key="n" :value="n" /></datalist>
      </label>
      <label class="flex flex-col gap-1 text-sm text-fg-2">Álbum
        <input v-model="album" class="input" list="edit-albums" maxlength="200" :disabled="!loaded">
        <datalist id="edit-albums"><option v-for="n in albumTitles" :key="n" :value="n" /></datalist>
      </label>
      <label class="flex flex-col gap-1 text-sm text-fg-2">Número de pista
        <input v-model="track" class="input" type="number" min="1" max="999" step="1" inputmode="numeric" :disabled="!loaded">
      </label>
      <p class="text-xs text-fg-3">Solo cambia en Sonoteca: no se modifican las etiquetas de los archivos. Si escribes un artista o álbum que ya existe, se une a él.</p>
      <p v-if="error" role="alert" class="err text-sm">{{ error }}</p>
      <div class="flex justify-end gap-2">
        <button type="button" class="btn" :disabled="busy" @click="dialog?.close()">Cancelar</button>
        <button type="submit" class="btn btn-accent" :disabled="busy || !loaded">Guardar</button>
      </div>
    </form>
  </dialog>
</template>
