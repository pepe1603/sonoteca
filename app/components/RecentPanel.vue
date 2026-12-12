<script setup lang="ts">
import type { PlayerSong } from '../composables/usePlayer'

defineEmits<{ add: [song: PlayerSong] }>()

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
  <div>
    <p v-if="error" role="alert" class="msg err">
      {{ error }} <button type="button" @click="load">Reintentar</button>
    </p>
    <p v-else-if="loading" class="msg">Cargando…</p>
    <p v-else-if="!songs.length" class="msg">Todavía no has escuchado nada.</p>
    <ul v-else class="list">
      <li v-for="s in songs" :key="s.audioFileId">
        <SongRow :song="s" :active="currentSong?.audioFileId === s.audioFileId" @play="player.play" @add="$emit('add', $event)" />
      </li>
    </ul>
  </div>
</template>
