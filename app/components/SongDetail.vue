<script setup lang="ts">
import { ChevronLeft, Music } from 'lucide-vue-next'
import type { PlayerSong } from '../composables/usePlayer'
import { byTrack } from '../utils/library'

const props = defineProps<{ query: { albumId: string } | { artistId: string } | { genreId: string }, title: string, subtitle: string }>()
defineEmits<{ back: [] }>()

const player = usePlayer()
const auth = useAuth()
const { removed, edited } = useSongMenu()
const { currentSong } = player
const songs = ref<PlayerSong[]>([])
const loading = ref(true)
const error = ref('')
const isAlbum = computed(() => 'albumId' in props.query)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const all: PlayerSong[] = []
    let page: PlayerSong[]
    do {
      page = await $fetch<PlayerSong[]>('/api/songs', { query: { ...props.query, limit: 500, offset: all.length } })
      all.push(...page)
    } while (page.length === 500)
    songs.value = isAlbum.value ? byTrack(all) : all
    player.setQueue(songs.value)
  } catch (e) {
    auth.expire(e)
    error.value = 'No se pudieron cargar las canciones.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
watch([removed, edited], load)
</script>

<template>
  <div>
    <div class="px-4 lg:px-8">
      <button type="button" class="btn !py-1.5" @click="$emit('back')">
        <ChevronLeft :size="16" :stroke-width="2" aria-hidden="true" /> Volver
      </button>
    </div>
    <div class="flex flex-col items-center gap-5 px-4 py-4 text-center sm:flex-row sm:items-end sm:text-left lg:px-8">
      <div class="w-48 shrink-0 sm:w-56">
        <slot name="art">
          <div class="flex aspect-square w-full items-center justify-center rounded-xl bg-surface text-fg-3 shadow-md" aria-hidden="true">
            <Music class="size-2/5" :stroke-width="1.75" />
          </div>
        </slot>
      </div>
      <div class="min-w-0 max-w-full flex-1">
        <h2 class="break-words text-2xl font-bold tracking-tight lg:text-3xl">{{ title }}</h2>
        <p class="break-words text-fg-2">{{ subtitle }}</p>
        <PlayButtons class="mt-3 sm:justify-start" :songs="songs" :disabled="loading" />
        <slot />
      </div>
    </div>
    <p v-if="error" role="alert" class="msg err">
      {{ error }} <button type="button" class="btn" @click="load">Reintentar</button>
    </p>
    <Skeleton v-else-if="loading" />
    <p v-else-if="!songs.length" class="msg">No hay canciones.</p>
    <ul v-else class="list">
      <li v-for="(s, i) in songs" :key="s.audioFileId">
        <SongRow :song="s" :number="isAlbum ? s.trackNumber ?? undefined : i + 1" :active="currentSong?.audioFileId === s.audioFileId" @play="player.play" />
      </li>
    </ul>
  </div>
</template>
