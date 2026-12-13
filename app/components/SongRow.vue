<script setup lang="ts">
import { Check, ListPlus, Plus } from 'lucide-vue-next'
import type { PlayerSong } from '../composables/usePlayer'
import { formatDuration } from '../utils/format'

const props = defineProps<{ song: PlayerSong, active: boolean, number?: number }>()
defineEmits<{ play: [song: PlayerSong], add: [song: PlayerSong] }>()

const player = usePlayer()
const { isPlaying } = player
const { artFor } = useAlbumArt()
const art = computed(() => artFor(props.song))
const queued = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

function playNext() {
  player.playNext(props.song)
  queued.value = true
  clearTimeout(timer)
  timer = setTimeout(() => { queued.value = false }, 1500)
}
</script>

<template>
  <div class="flex items-center gap-0.5 rounded-lg transition-colors hover:bg-surface">
    <button
      type="button"
      class="row flex-1 hover:!bg-transparent"
      :class="{ active }"
      :aria-current="active ? 'true' : undefined"
      :disabled="!song.audioFileId"
      :aria-label="song.audioFileId ? `Reproducir ${song.title} de ${song.artistName}` : `${song.title}: sin archivo de audio`"
      @click="$emit('play', song)"
    >
      <span class="flex min-w-6 shrink-0 justify-center text-sm tabular-nums" :class="active ? 'text-accent' : 'text-fg-3'">
        <span v-if="active && isPlaying" class="eq" aria-hidden="true"><i /><i /><i /></span>
        <template v-else>{{ number }}</template>
      </span>
      <Cover class="!w-10 shrink-0 !rounded-md" :id="art?.id ?? song.id" :title="song.title" :has-artwork="art?.hasArtwork ?? false" :version="art?.updatedAt" />
      <span class="t">
        <strong :class="active && 'text-accent'">{{ song.title }}</strong>
        <small>{{ song.artistName }}<span v-if="song.albumTitle" class="lg:hidden"> · {{ song.albumTitle }}</span></small>
      </span>
      <span class="meta hidden w-1/4 shrink-0 truncate lg:block">{{ song.albumTitle }}</span>
      <span v-if="song.format" class="hidden shrink-0 rounded border border-line px-1 text-[10px] uppercase text-fg-3 sm:inline">{{ song.format }}</span>
      <span class="meta w-10 shrink-0 text-right tabular-nums">{{ formatDuration(song.durationMs) }}</span>
    </button>
    <button
      type="button"
      class="icon-btn !size-8 sm:!size-9"
      :disabled="!song.audioFileId"
      title="Reproducir a continuación"
      :aria-label="`Reproducir ${song.title} a continuación`"
      @click="playNext"
    >
      <component :is="queued ? Check : ListPlus" :size="17" :stroke-width="1.75" aria-hidden="true" />
    </button>
    <span role="status" class="sr-only">{{ queued ? `${song.title} sonará a continuación` : '' }}</span>
    <slot>
      <button
        type="button"
        class="icon-btn !size-8 sm:!size-9"
        aria-haspopup="dialog"
        title="Añadir a playlist"
        :aria-label="`Añadir ${song.title} a playlist`"
        @click="$emit('add', song)"
      >
        <Plus :size="17" :stroke-width="1.75" aria-hidden="true" />
      </button>
    </slot>
  </div>
</template>

<style scoped>
.eq { display: flex; align-items: flex-end; gap: 2px; height: 12px; }
.eq i { width: 3px; height: 100%; background: var(--accent); transform-origin: bottom; animation: eq .8s ease-in-out infinite alternate; }
.eq i:nth-child(2) { animation-delay: -.6s; }
.eq i:nth-child(3) { animation-delay: -.3s; }
@keyframes eq { from { transform: scaleY(.25); } to { transform: scaleY(1); } }
</style>
