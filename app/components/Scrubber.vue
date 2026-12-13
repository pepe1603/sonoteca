<script setup lang="ts">
import { formatDuration } from '../utils/format'

const player = usePlayer()
const { currentSong, positionMs, durationMs } = player
</script>

<template>
  <div class="flex w-full items-center gap-2 text-[11px] tabular-nums text-fg-3">
    <span class="w-9 text-right">{{ formatDuration(positionMs) }}</span>
    <input
      class="h-4 min-w-0 flex-1"
      type="range"
      min="0"
      :max="Math.max(durationMs, 1)"
      step="1000"
      :value="positionMs"
      :disabled="!currentSong"
      aria-label="Posición"
      :aria-valuetext="`${formatDuration(positionMs)} de ${formatDuration(durationMs)}`"
      @input="player.seek(Number(($event.target as HTMLInputElement).value))"
    >
    <span class="w-9">{{ formatDuration(durationMs) }}</span>
  </div>
</template>
