<script setup lang="ts">
import type { PlayerSong } from '../composables/usePlayer'

const props = defineProps<{ query: { albumId: string } | { artistId: string } | { genreId: string } }>()
defineEmits<{ back: [], add: [song: PlayerSong] }>()

const player = usePlayer()
const auth = useAuth()
const { currentSong } = player
const songs = ref<PlayerSong[]>([])
const loading = ref(true)
const error = ref('')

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
    songs.value = all
    player.setQueue(songs.value)
  } catch (e) {
    auth.expire(e)
    error.value = 'No se pudieron cargar las canciones.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div>
    <div class="detail">
      <button type="button" class="back" @click="$emit('back')">← Volver</button>
      <slot />
    </div>
    <p v-if="error" role="alert" class="msg err">
      {{ error }} <button type="button" @click="load">Reintentar</button>
    </p>
    <p v-else-if="loading" class="msg">Cargando…</p>
    <p v-else-if="!songs.length" class="msg">No hay canciones.</p>
    <ul v-else class="list">
      <li v-for="s in songs" :key="s.audioFileId">
        <SongRow :song="s" :active="currentSong?.audioFileId === s.audioFileId" @play="player.play" @add="$emit('add', $event)" />
      </li>
    </ul>
  </div>
</template>
