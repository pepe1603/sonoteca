<script setup lang="ts">
import type { PlayerSong } from '../composables/usePlayer'
import { formatDuration } from '../utils/format'

defineProps<{ song: PlayerSong, active: boolean }>()
defineEmits<{ play: [song: PlayerSong], add: [song: PlayerSong] }>()
</script>

<template>
  <div class="songrow">
    <button
      type="button"
      class="row"
      :class="{ active }"
      :disabled="!song.audioFileId"
      :aria-label="song.audioFileId ? `Reproducir ${song.title} de ${song.artistName}` : `${song.title}: sin archivo de audio`"
      @click="$emit('play', song)"
    >
      <span class="t">
        <strong>{{ song.title }}</strong>
        <small>{{ song.artistName }}<template v-if="song.albumTitle"> · {{ song.albumTitle }}</template></small>
      </span>
      <span v-if="song.format" class="fmt">{{ song.format }}</span>
      <span class="dur">{{ formatDuration(song.durationMs) }}</span>
    </button>
    <slot>
      <button
        type="button"
        class="ctl"
        aria-haspopup="dialog"
        title="Añadir a playlist"
        :aria-label="`Añadir ${song.title} a playlist`"
        @click="$emit('add', song)"
      >+</button>
    </slot>
  </div>
</template>
