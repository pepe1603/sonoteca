<script setup lang="ts">
import { Volume1, Volume2, VolumeX } from 'lucide-vue-next'

const player = usePlayer()
const { volume } = player
</script>

<template>
  <div class="flex items-center gap-2 text-fg-2">
    <component :is="volume === 0 ? VolumeX : volume < 50 ? Volume1 : Volume2" :size="18" :stroke-width="1.75" class="shrink-0" aria-hidden="true" />
    <input
      class="min-w-0 flex-1"
      type="range"
      min="0"
      max="100"
      :value="volume"
      aria-label="Volumen"
      @input="player.setVolume(Number(($event.target as HTMLInputElement).value))"
    >
  </div>
</template>
