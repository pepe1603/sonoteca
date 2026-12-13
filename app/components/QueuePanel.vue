<script setup lang="ts">
import type { PlayerSong } from '../composables/usePlayer'
import { formatDuration } from '../utils/format'
import { keyOf } from '../utils/queue'

defineEmits<{ close: [] }>()

const player = usePlayer()
const { currentSong, shuffle, repeatMode, upNext } = player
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
  <dialog ref="dialog" aria-labelledby="queue-title" @close="$emit('close')">
    <h2 id="queue-title">Cola</h2>
    <form method="dialog" class="form">
      <button ref="closeButton" type="submit">Cerrar</button>
    </form>
    <p v-if="!currentSong" class="msg">Nada en reproducción.</p>
    <template v-else>
      <div class="detail">
        <div class="t">
          <small>Sonando ahora</small>
          <strong>{{ currentSong.title }}</strong>
          <small>{{ currentSong.artistName }}</small>
        </div>
      </div>
      <p v-if="repeatMode === 'one'" class="msg">Repetir una: esta canción se repite al terminar. Con «Siguiente» sigue la lista de abajo.</p>
      <h3 class="msg">A continuación{{ shuffle ? ' (aleatorio)' : '' }}</h3>
      <p v-if="upNext.stops" class="msg">Al terminar esta canción se detiene. «Siguiente» vuelve a empezar así:</p>
      <p v-if="!upNext.songs.length" class="msg">No hay más canciones.</p>
      <ol v-else class="list">
        <li v-for="(s, i) in upNext.songs" :key="keyOf(s)" class="songrow">
          <button type="button" class="row" :aria-label="`Saltar a ${s.title} de ${s.artistName}`" @click="jump(s)">
            <span class="t"><strong>{{ s.title }}</strong><small>{{ s.artistName }}</small></span>
            <span class="dur">{{ formatDuration(s.durationMs) }}</span>
          </button>
          <button type="button" class="ctl" data-remove :aria-label="`Quitar ${s.title} de la cola (posición ${i + 1})`" @click="remove(s, i)">✕</button>
        </li>
      </ol>
      <p v-if="repeatMode === 'all' && !upNext.stops" class="msg">Repetir toda la lista: después vuelve a empezar.</p>
    </template>
  </dialog>
</template>
