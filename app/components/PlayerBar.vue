<script setup lang="ts">
import { ListMusic, Maximize2, Pause, Play, SkipForward } from 'lucide-vue-next'

defineEmits<{ queue: [], expand: [] }>()

const player = usePlayer()
const { currentSong, isPlaying, playError } = player
const { artFor } = useAlbumArt()
const art = computed(() => currentSong.value ? artFor(currentSong.value) : undefined)
</script>

<template>
  <section aria-label="Reproductor">
    <div class="glass hidden grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] items-center gap-4 border-t border-line bg-player px-4 py-2 lg:grid">
      <PlayerControls class="justify-self-start" />
      <div class="mx-auto flex w-full max-w-xl items-center gap-3">
        <Cover class="!w-12 shrink-0 !rounded-md" :id="art?.id ?? currentSong?.id ?? ''" :title="currentSong?.title ?? ''" :has-artwork="art?.hasArtwork ?? false" :version="art?.updatedAt" />
        <div class="min-w-0 flex-1 text-center">
          <p class="truncate text-sm font-medium">{{ currentSong?.title ?? 'Nada en reproducción' }}</p>
          <p v-if="playError" role="alert" class="err truncate text-xs">No se pudo reproducir</p>
          <p v-else class="truncate text-xs text-fg-2">{{ currentSong?.artistName }}</p>
          <Scrubber />
        </div>
      </div>
      <div class="flex items-center justify-end gap-1">
        <FavoriteButton :song="currentSong" />
        <VolumeControl class="w-32" />
        <button type="button" class="icon-btn" aria-label="Cola" aria-haspopup="dialog" @click="$emit('queue')"><ListMusic :size="18" :stroke-width="1.75" /></button>
        <button type="button" class="icon-btn" aria-label="Ampliar reproductor" aria-haspopup="dialog" :disabled="!currentSong" @click="$emit('expand')"><Maximize2 :size="16" :stroke-width="2" /></button>
      </div>
    </div>

    <div v-if="currentSong" class="glass mx-2 mb-2 flex items-center gap-2 rounded-2xl border border-line bg-player p-2 shadow-lg lg:hidden">
      <button type="button" class="flex min-w-0 flex-1 items-center gap-3 text-left" aria-haspopup="dialog" :aria-label="`Abrir reproductor: ${currentSong.title}`" @click="$emit('expand')">
        <Cover class="!w-11 shrink-0 !rounded-md" :id="art?.id ?? currentSong.id" :title="currentSong.title" :has-artwork="art?.hasArtwork ?? false" :version="art?.updatedAt" />
        <span class="t"><strong>{{ currentSong.title }}</strong><small v-if="playError" role="alert" class="!text-error">No se pudo reproducir</small><small v-else>{{ currentSong.artistName }}</small></span>
      </button>
      <button type="button" class="icon-btn !size-11 !text-fg" :aria-label="isPlaying ? 'Pausar' : 'Reproducir'" @click="player.toggle()">
        <component :is="isPlaying ? Pause : Play" :size="22" :stroke-width="1.75" fill="currentColor" />
      </button>
      <button type="button" class="icon-btn !size-11 !text-fg" aria-label="Siguiente" @click="player.next()">
        <SkipForward :size="22" :stroke-width="1.75" fill="currentColor" />
      </button>
    </div>
  </section>
</template>
