<script setup lang="ts">
import { AudioLines, Check, Ellipsis, ListPlus, Plus } from 'lucide-vue-next'
import type { PlayerSong } from '../composables/usePlayer'

const emit = defineEmits<{ add: [song: PlayerSong] }>()

const player = usePlayer()
const auth = useAuth()
const { currentSong } = player
const { artFor } = useAlbumArt()
const songs = ref<PlayerSong[]>([])
const loading = ref(true)
const error = ref('')
const cards = computed(() => songs.value.map(song => ({ song, art: artFor(song) })))
const queued = ref<PlayerSong | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined

const menu = ref<PlayerSong | null>(null)
const dialog = ref<HTMLDialogElement | null>(null)

async function openMenu(song: PlayerSong) {
  menu.value = song
  await nextTick()
  dialog.value?.showModal()
}

function playNext(song: PlayerSong) {
  dialog.value?.close()
  player.playNext(song)
  queued.value = song
  clearTimeout(timer)
  timer = setTimeout(() => { queued.value = null }, 1500)
}

function addToPlaylist(song: PlayerSong) {
  dialog.value?.close()
  emit('add', song)
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    songs.value = await $fetch<PlayerSong[]>('/api/history')
    player.setQueue(songs.value)
  } catch (e) {
    auth.expire(e)
    error.value = 'No se pudo cargar el historial.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <section aria-labelledby="recent-title">
    <h2 id="recent-title" class="px-4 text-lg font-semibold lg:px-8">Escuchado recientemente</h2>
    <p v-if="error" role="alert" class="msg err">
      {{ error }} <button type="button" class="btn" @click="load">Reintentar</button>
    </p>
    <Skeleton v-else-if="loading" grid />
    <p v-else-if="!songs.length" class="msg">Todavía no has escuchado nada.</p>
    <ul v-else class="grid grid-cols-2 gap-4 px-4 py-3 sm:grid-cols-3 lg:grid-cols-4 lg:px-8 xl:grid-cols-5">
      <li v-for="{ song, art } in cards" :key="song.audioFileId" class="relative min-w-0">
        <button
          type="button"
          class="flex w-full min-w-0 flex-col rounded-xl text-left transition hover:brightness-110 active:scale-[.98] disabled:opacity-40"
          :disabled="!song.audioFileId"
          :aria-current="currentSong?.audioFileId === song.audioFileId ? 'true' : undefined"
          :aria-label="song.audioFileId ? `Reproducir ${song.title} de ${song.artistName}` : `${song.title}: sin archivo de audio`"
          @click="player.play(song)"
        >
          <span class="relative block w-full">
            <Cover :id="art?.id ?? song.id" :title="song.title" :has-artwork="art?.hasArtwork ?? false" :version="art?.updatedAt" />
            <span v-if="currentSong?.audioFileId === song.audioFileId" class="absolute bottom-2 right-2 flex size-8 items-center justify-center rounded-full bg-accent text-white">
              <AudioLines :size="16" :stroke-width="2" aria-hidden="true" />
            </span>
          </span>
          <strong class="mt-2 w-full truncate pr-9 text-sm font-medium" :class="currentSong?.audioFileId === song.audioFileId && 'text-accent'">{{ song.title }}</strong>
          <small class="w-full truncate pr-9 text-xs text-fg-2">{{ song.artistName }}</small>
        </button>
        <button type="button" class="icon-btn absolute bottom-0 right-0" aria-haspopup="dialog" :aria-label="`Más opciones de ${song.title}`" @click="openMenu(song)">
          <component :is="queued === song ? Check : Ellipsis" :size="18" :stroke-width="1.75" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <dialog v-if="menu" ref="dialog" class="sheet" aria-labelledby="song-menu-title" @close="menu = null">
      <h2 id="song-menu-title">{{ menu.title }}</h2>
      <ul class="list">
        <li>
          <button type="button" class="row !py-3" :disabled="!menu.audioFileId" @click="playNext(menu)">
            <ListPlus :size="18" :stroke-width="1.75" class="shrink-0 text-accent" aria-hidden="true" /> Reproducir a continuación
          </button>
        </li>
        <li>
          <button type="button" class="row !py-3" @click="addToPlaylist(menu)">
            <Plus :size="18" :stroke-width="1.75" class="shrink-0 text-accent" aria-hidden="true" /> Añadir a playlist
          </button>
        </li>
      </ul>
      <form method="dialog" class="form justify-end">
        <button type="submit" class="btn">Cerrar</button>
      </form>
    </dialog>
    <p role="status" class="sr-only">{{ queued ? `${queued.title} sonará a continuación` : '' }}</p>
  </section>
</template>
