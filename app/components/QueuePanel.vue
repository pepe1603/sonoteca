<script setup lang="ts">
import { X } from 'lucide-vue-next'
import type { PlayerSong } from '../composables/usePlayer'
import { formatDuration } from '../utils/format'
import { keyOf } from '../utils/queue'

defineEmits<{ close: [] }>()

const player = usePlayer()
const { currentSong, shuffle, repeatMode, upNext } = player
const { artFor } = useAlbumArt()
const art = computed(() => currentSong.value ? artFor(currentSong.value) : undefined)
const dialog = ref<HTMLDialogElement | null>(null)
const closeButton = ref<HTMLButtonElement | null>(null)

function jump(song: PlayerSong) {
  player.jump(song)
  closeButton.value?.focus()
}

async function remove(song: PlayerSong, index: number) {
  player.removeFromQueue(song)
  await nextTick()
  const buttons = dialog.value?.querySelectorAll<HTMLButtonElement>('[data-remove]')
  const next = buttons?.[Math.min(index, buttons.length - 1)]
  if (next) next.focus()
  else closeButton.value?.focus()
}

onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="drawer" aria-labelledby="queue-title" @close="$emit('close')">
    <div class="flex items-center justify-between pr-3 pt-[env(safe-area-inset-top)]">
      <h2 id="queue-title">Cola</h2>
      <form method="dialog">
        <button ref="closeButton" type="submit" class="icon-btn" aria-label="Cerrar"><X :size="20" :stroke-width="1.75" aria-hidden="true" /></button>
      </form>
    </div>
    <p v-if="!currentSong" class="msg">Nada en reproducción.</p>
    <template v-else>
      <div class="mx-4 flex items-center gap-3 rounded-xl border border-line bg-surface p-3">
        <Cover class="!w-14 shrink-0 !rounded-md" :id="art?.id ?? currentSong.id" :title="currentSong.title" :has-artwork="art?.hasArtwork ?? false" :version="art?.updatedAt" />
        <div class="t">
          <small>Sonando ahora</small>
          <strong>{{ currentSong.title }}</strong>
          <small>{{ currentSong.artistName }}</small>
        </div>
      </div>
      <p v-if="repeatMode === 'one'" class="msg">Repetir una: esta canción se repite al terminar. Con «Siguiente» sigue la lista de abajo.</p>
      <h3 class="px-4 pb-1 pt-4 text-sm font-semibold">A continuación{{ shuffle ? ' (aleatorio)' : '' }}</h3>
      <p v-if="upNext.stops" class="msg">Al terminar esta canción se detiene. «Siguiente» vuelve a empezar así:</p>
      <p v-if="!upNext.songs.length" class="msg">No hay más canciones.</p>
      <ol v-else class="list !px-2">
        <li v-for="(s, i) in upNext.songs" :key="keyOf(s)" class="flex items-center gap-1">
          <button type="button" class="row flex-1" :aria-label="`Saltar a ${s.title} de ${s.artistName}`" @click="jump(s)">
            <span class="t"><strong>{{ s.title }}</strong><small>{{ s.artistName }}</small></span>
            <span class="meta shrink-0 tabular-nums">{{ formatDuration(s.durationMs) }}</span>
          </button>
          <button type="button" class="icon-btn" data-remove :aria-label="`Quitar ${s.title} de la cola (posición ${i + 1})`" @click="remove(s, i)"><X :size="16" :stroke-width="2" aria-hidden="true" /></button>
        </li>
      </ol>
      <p v-if="repeatMode === 'all' && !upNext.stops" class="msg">Repetir toda la lista: después vuelve a empezar.</p>
    </template>
  </dialog>
</template>
