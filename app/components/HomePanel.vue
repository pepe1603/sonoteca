<script setup lang="ts">
import { Pause, Play } from 'lucide-vue-next'
import type { PlayerSong } from '../composables/usePlayer'
import { greeting } from '../utils/greeting'

defineEmits<{ go: [tab: 'recent' | 'library'] }>()

const player = usePlayer()
const auth = useAuth()
const { currentSong, isPlaying } = player
const { artFor } = useAlbumArt()
const { menuSong, removed, edited } = useSongMenu()
const recent = ref<PlayerSong[]>([])
const top = ref<(PlayerSong & { plays?: number })[]>([])
const counts = ref<{ songs: number, albums: number, artists: number } | null>(null)
const loading = ref(true)
const error = ref('')
let req = 0

async function load() {
  const id = ++req
  loading.value = true
  error.value = ''
  try {
    const [r, t, h] = await Promise.all([
      $fetch<PlayerSong[]>('/api/history', { query: { limit: 10 } }),
      $fetch<PlayerSong[]>('/api/history', { query: { sort: 'plays', limit: 5 } }),
      $fetch<{ counts: { songs: number, albums: number, artists: number } }>('/api/health'),
    ])
    if (id !== req) return
    recent.value = r
    top.value = t
    counts.value = h.counts
  } catch (e) {
    auth.expire(e)
    if (id === req) error.value = 'No se pudo cargar el inicio.'
  } finally {
    if (id === req) loading.value = false
  }
}

function playFrom(list: PlayerSong[], song: PlayerSong) {
  player.setQueue(list)
  player.play(song)
}

onMounted(load)
watch([removed, edited], load)
</script>

<template>
  <section aria-labelledby="home-title" class="px-4 py-3 lg:px-8">
    <h2 id="home-title" class="text-2xl font-extrabold tracking-tight">{{ greeting() }}</h2>
    <p v-if="error" role="alert" class="msg err">
      {{ error }} <button type="button" class="btn" @click="load">Reintentar</button>
    </p>
    <Skeleton v-else-if="loading" />
    <div v-else-if="counts && !counts.songs" class="msg">
      <p>Tu biblioteca está vacía.</p>
      <button type="button" class="btn btn-accent mt-3" @click="$emit('go', 'library')">Añadir una carpeta</button>
    </div>
    <template v-else>
      <p class="text-sm text-fg-2">{{ counts?.songs }} canciones · {{ counts?.albums }} álbumes · {{ counts?.artists }} artistas</p>

      <div v-if="currentSong" class="mt-4 flex items-center gap-3 rounded-xl bg-surface p-3">
        <div class="min-w-0 flex-1">
          <small class="text-xs text-fg-2">{{ isPlaying ? 'Reproduciendo' : 'Continuar escuchando' }}</small>
          <strong class="block truncate">{{ currentSong.title }}</strong>
          <small class="block truncate text-xs text-fg-2">{{ currentSong.artistName }}</small>
        </div>
        <button type="button" class="btn btn-accent" @click="player.toggle()">
          <component :is="isPlaying ? Pause : Play" :size="16" :stroke-width="2" aria-hidden="true" />{{ isPlaying ? 'Pausar' : 'Continuar' }}
        </button>
      </div>

      <template v-if="recent.length">
        <div class="mt-6 flex items-baseline justify-between">
          <h3 class="text-lg font-semibold">Escuchado recientemente</h3>
          <button type="button" class="text-sm text-accent" @click="$emit('go', 'recent')">Ver todo</button>
        </div>
        <ul class="-mx-4 mt-2 flex gap-4 overflow-x-auto px-4 pb-2 lg:-mx-8 lg:px-8">
          <li v-for="s in recent" :key="s.audioFileId" class="w-36 shrink-0">
            <button type="button" class="flex w-full flex-col text-left transition active:scale-[.98] disabled:opacity-40" :disabled="!s.audioFileId" :aria-label="`Reproducir ${s.title} de ${s.artistName}`" @click="playFrom(recent, s)">
              <Cover :id="artFor(s)?.id ?? s.id" :title="s.title" :has-artwork="artFor(s)?.hasArtwork ?? false" :version="artFor(s)?.updatedAt" />
              <strong class="mt-2 w-full truncate text-sm font-medium" :class="currentSong?.audioFileId === s.audioFileId && 'text-accent'">{{ s.title }}</strong>
              <small class="w-full truncate text-xs text-fg-2">{{ s.artistName }}</small>
            </button>
          </li>
        </ul>
      </template>

      <template v-if="top.length">
        <h3 class="mt-6 text-lg font-semibold">Más escuchadas</h3>
        <ul class="list -mx-4 lg:-mx-8">
          <li v-for="(s, i) in top" :key="s.audioFileId">
            <SongRow :song="s" :number="i + 1" :active="currentSong?.audioFileId === s.audioFileId" @play="playFrom(top, $event)">
              <span class="meta shrink-0 tabular-nums">{{ s.plays }} {{ s.plays === 1 ? 'vez' : 'veces' }}</span>
            </SongRow>
          </li>
        </ul>
      </template>

      <p v-if="!recent.length && !top.length" class="msg">Todavía no has escuchado nada. Elige algo en Canciones o Álbumes.</p>
    </template>
  </section>
</template>
