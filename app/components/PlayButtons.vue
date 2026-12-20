<script setup lang="ts">
import { Play, Shuffle } from 'lucide-vue-next'
import type { PlayerSong } from '../composables/usePlayer'

const props = defineProps<{ songs: PlayerSong[], playlistId?: string, disabled?: boolean, note?: string }>()
const player = usePlayer()
const toast = useToast()
const empty = computed(() => props.disabled || !props.songs.some(s => s.audioFileId))

function start(random: boolean) {
  player.playAll(props.songs, random, props.playlistId)
  if (props.note) toast.warning(props.note)
}
</script>

<template>
  <div class="flex gap-2 max-sm:[&>button]:flex-1">
    <button type="button" class="btn btn-accent" :disabled="empty" @click="start(false)">
      <Play :size="16" :stroke-width="2" fill="currentColor" aria-hidden="true" /> Reproducir
    </button>
    <button type="button" class="btn btn-soft" :disabled="empty" @click="start(true)">
      <Shuffle :size="16" :stroke-width="2" aria-hidden="true" /> Aleatorio
    </button>
  </div>
</template>
