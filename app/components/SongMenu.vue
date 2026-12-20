<script setup lang="ts">
import { ListPlus, Pencil, Plus, Star, Trash2 } from 'lucide-vue-next'
import type { PlayerSong } from '../composables/usePlayer'

const props = defineProps<{ song: PlayerSong }>()
const emit = defineEmits<{ add: [song: PlayerSong], edit: [song: PlayerSong], delete: [song: PlayerSong], close: [] }>()

const player = usePlayer()
const toast = useToast()
const favorites = useFavorites()
const dialog = ref<HTMLDialogElement | null>(null)

function playNext() {
  player.playNext(props.song)
  toast.success(`«${props.song.title}» sonará a continuación.`)
  dialog.value?.close()
}

function favorite() {
  dialog.value?.close()
  favorites.toggle(props.song)
}

function add() {
  dialog.value?.close()
  emit('add', props.song)
}

function edit() {
  dialog.value?.close()
  emit('edit', props.song)
}

function remove() {
  dialog.value?.close()
  emit('delete', props.song)
}

onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="sheet" aria-labelledby="song-menu-title" @close="emit('close')">
    <h2 id="song-menu-title">{{ song.title }}</h2>
    <ul class="list">
      <li>
        <button type="button" class="row !py-3" :disabled="!song.audioFileId" @click="playNext">
          <ListPlus :size="18" :stroke-width="1.75" class="shrink-0 text-accent" aria-hidden="true" /> Reproducir a continuación
        </button>
      </li>
      <li>
        <button type="button" class="row !py-3" @click="favorite">
          <Star :size="18" :stroke-width="1.75" class="shrink-0 text-accent" :fill="favorites.has(song.id) ? 'currentColor' : 'none'" aria-hidden="true" /> {{ favorites.has(song.id) ? 'Quitar de Favoritos' : 'Añadir a Favoritos' }}
        </button>
      </li>
      <li>
        <button type="button" class="row !py-3" @click="add">
          <Plus :size="18" :stroke-width="1.75" class="shrink-0 text-accent" aria-hidden="true" /> Añadir a playlist
        </button>
      </li>
      <li>
        <button type="button" class="row !py-3" @click="edit">
          <Pencil :size="18" :stroke-width="1.75" class="shrink-0 text-accent" aria-hidden="true" /> Editar información…
        </button>
      </li>
      <li>
        <button type="button" class="row !py-3 text-error" :disabled="!song.audioFileId" @click="remove">
          <Trash2 :size="18" :stroke-width="1.75" class="shrink-0" aria-hidden="true" /> Eliminar…
        </button>
      </li>
    </ul>
    <form method="dialog" class="form justify-end">
      <button type="submit" class="btn">Cerrar</button>
    </form>
  </dialog>
</template>
