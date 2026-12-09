<script setup lang="ts">
import type { PlayerSong } from '../composables/usePlayer'
import { formatDuration } from '../utils/format'

defineProps<{ song: PlayerSong, active: boolean }>()
defineEmits<{ play: [song: PlayerSong] }>()
</script>

<template>
  <button
    type="button"
    class="row"
    :class="{ active }"
    :aria-label="`Reproducir ${song.title} de ${song.artistName}`"
    @click="$emit('play', song)"
  >
    <span class="t">
      <strong>{{ song.title }}</strong>
      <small>{{ song.artistName }}<template v-if="song.albumTitle"> · {{ song.albumTitle }}</template></small>
    </span>
    <span class="fmt">{{ song.format }}</span>
    <span class="dur">{{ formatDuration(song.durationMs) }}</span>
  </button>
</template>
