<script setup lang="ts">
import type { PlayerSong } from '../composables/usePlayer'

const player = usePlayer()
const auth = useAuth()
const favorites = useFavorites()
const { currentSong } = player
const { removed, edited } = useSongMenu()
const songs = ref<PlayerSong[]>([])
const loading = ref(true)
const error = ref('')
let req = 0

async function load() {
  const id = ++req
  error.value = ''
  try {
    const list = await $fetch<PlayerSong[]>('/api/favorites')
    if (id !== req) return
    songs.value = list
    player.setQueue(list)
  } catch (e) {
    auth.expire(e)
    if (id === req) error.value = 'No se pudieron cargar los favoritos.'
  } finally {
    if (id === req) loading.value = false
  }
}

onMounted(load)
watch([removed, edited, favorites.version], load)
</script>

<template>
  <section aria-labelledby="favorites-title">
    <h2 id="favorites-title" class="px-4 text-lg font-semibold lg:px-8">Favoritos</h2>
    <PlayButtons v-if="songs.length" class="px-4 py-2 lg:px-8" :songs="songs" />
    <p v-if="error" role="alert" class="msg err">
      {{ error }} <button type="button" class="btn" @click="load">Reintentar</button>
    </p>
    <Skeleton v-else-if="loading" />
    <p v-else-if="!songs.length" class="msg">Aún no tienes favoritos. Toca la estrella de una canción.</p>
    <ul v-else class="list">
      <li v-for="(s, i) in songs" :key="s.id">
        <SongRow :song="s" :number="i + 1" :active="currentSong?.audioFileId === s.audioFileId" @play="player.play" />
      </li>
    </ul>
  </section>
</template>
