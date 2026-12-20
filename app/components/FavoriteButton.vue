<script setup lang="ts">
import { Star } from 'lucide-vue-next'
import type { PlayerSong } from '../composables/usePlayer'

const props = defineProps<{ song: PlayerSong | null }>()
const favorites = useFavorites()
const on = computed(() => favorites.has(props.song?.id))
</script>

<template>
  <button type="button" class="icon-btn" :class="on && '!text-accent'" :disabled="!song" :aria-pressed="on" :aria-label="on ? 'Quitar de Favoritos' : 'Añadir a Favoritos'" @click="song && favorites.toggle(song)">
    <Star :size="18" :stroke-width="1.75" :fill="on ? 'currentColor' : 'none'" aria-hidden="true" />
  </button>
</template>
