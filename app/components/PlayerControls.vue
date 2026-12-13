<script setup lang="ts">
import { Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from 'lucide-vue-next'

defineProps<{ large?: boolean }>()

const player = usePlayer()
const { currentSong, isPlaying, shuffle, repeatMode } = player
const repeatLabel = { off: 'Repetir: desactivado', all: 'Repetir: toda la lista', one: 'Repetir: una canción' }
</script>

<template>
  <div class="flex items-center justify-center" :class="large ? 'gap-5' : 'gap-1'">
    <button type="button" class="icon-btn" :class="{ '!text-accent': shuffle }" :aria-pressed="shuffle" aria-label="Aleatorio" @click="player.toggleShuffle()">
      <Shuffle :size="large ? 22 : 16" :stroke-width="2" />
    </button>
    <button type="button" class="icon-btn" :disabled="!currentSong" aria-label="Anterior" @click="player.prev()">
      <SkipBack :size="large ? 30 : 18" :stroke-width="1.75" fill="currentColor" />
    </button>
    <button
      type="button"
      class="icon-btn !text-fg"
      :class="{ '!size-16': large }"
      :disabled="!currentSong"
      :aria-label="isPlaying ? 'Pausar' : 'Reproducir'"
      @click="player.toggle()"
    >
      <component :is="isPlaying ? Pause : Play" :size="large ? 40 : 22" :stroke-width="1.75" fill="currentColor" />
    </button>
    <button type="button" class="icon-btn" :disabled="!currentSong" aria-label="Siguiente" @click="player.next()">
      <SkipForward :size="large ? 30 : 18" :stroke-width="1.75" fill="currentColor" />
    </button>
    <button type="button" class="icon-btn" :class="{ '!text-accent': repeatMode !== 'off' }" :aria-label="repeatLabel[repeatMode]" @click="player.cycleRepeat()">
      <component :is="repeatMode === 'one' ? Repeat1 : Repeat" :size="large ? 22 : 16" :stroke-width="2" />
    </button>
  </div>
</template>
