<script setup lang="ts">
import { AudioLines, Ellipsis } from 'lucide-vue-next'
import type { PlayerSong } from '../composables/usePlayer'

const player = usePlayer()
const auth = useAuth()
const { currentSong } = player
const { artFor } = useAlbumArt()
const { menuSong, removed, edited } = useSongMenu()
const songs = ref<(PlayerSong & { plays?: number })[]>([])
const sort = ref<'recent' | 'plays'>('recent')
const SORTS = [{ id: 'recent', label: 'Recientes' }, { id: 'plays', label: 'Más escuchadas' }] as const
let req = 0
const loading = ref(true)
const error = ref('')
const cards = computed(() => songs.value.map(song => ({ song, art: artFor(song) })))

async function load() {
  const id = ++req
  loading.value = true
  error.value = ''
  try {
    const list = await $fetch<PlayerSong[]>('/api/history', { query: { sort: sort.value } })
    if (id !== req) return
    songs.value = list
    player.setQueue(list)
  } catch (e) {
    auth.expire(e)
    if (id === req) error.value = 'No se pudo cargar el historial.'
  } finally {
    if (id === req) loading.value = false
  }
}

onMounted(load)
watch([removed, edited, sort], load)
</script>

<template>
  <section aria-labelledby="recent-title">
    <h2 id="recent-title" class="px-4 text-lg font-semibold lg:px-8">{{ sort === 'plays' ? 'Más escuchadas' : 'Escuchado recientemente' }}</h2>
    <div class="form !py-2" role="group" aria-label="Orden del historial">
      <button v-for="s in SORTS" :key="s.id" type="button" class="btn !py-1.5" :class="sort === s.id && 'btn-accent'" :aria-pressed="sort === s.id" @click="sort = s.id">{{ s.label }}</button>
    </div>
    <PlayButtons v-if="songs.length && !loading" class="px-4 pb-2 lg:px-8" :songs="songs" />
    <p v-if="error" role="alert" class="msg err">
      {{ error }} <button type="button" class="btn" @click="load">Reintentar</button>
    </p>
    <Skeleton v-else-if="loading" :grid="sort === 'recent'" />
    <p v-else-if="!songs.length" class="msg">Todavía no has escuchado nada.</p>
    <ul v-else-if="sort === 'plays'" class="list">
      <li v-for="(s, i) in songs" :key="s.audioFileId">
        <SongRow :song="s" :number="i + 1" :active="currentSong?.audioFileId === s.audioFileId" @play="player.play">
          <span class="meta shrink-0 tabular-nums">{{ s.plays }} {{ s.plays === 1 ? 'vez' : 'veces' }}</span>
        </SongRow>
      </li>
    </ul>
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
        <button type="button" class="icon-btn absolute bottom-0 right-0" aria-haspopup="dialog" :aria-label="`Más opciones de ${song.title}`" @click="menuSong = song">
          <Ellipsis :size="18" :stroke-width="1.75" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </section>
</template>
