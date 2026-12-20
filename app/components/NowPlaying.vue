<script setup lang="ts">
import { ChevronDown, ListMusic } from 'lucide-vue-next'

defineEmits<{ close: [], queue: [] }>()

const { currentSong, playError } = usePlayer()
const { artFor } = useAlbumArt()
const art = computed(() => currentSong.value ? artFor(currentSong.value) : undefined)
const dialog = ref<HTMLDialogElement | null>(null)

onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="fullscreen" aria-label="Reproduciendo ahora" @close="$emit('close')">
    <div class="mx-auto flex min-h-full max-w-md flex-col justify-between gap-3 px-6 [@media(min-height:700px)]:gap-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))]">
      <form method="dialog">
        <button type="submit" class="icon-btn" aria-label="Cerrar reproductor"><ChevronDown :size="28" :stroke-width="1.75" /></button>
      </form>
      <Cover class="mx-auto !w-[min(100%,45dvh,max(8rem,100dvh_-_23rem))] shadow-2xl [@media(min-height:700px)]:!w-[min(100%,45dvh,100dvh_-_28rem)]" :id="art?.id ?? currentSong?.id ?? ''" :title="currentSong?.title ?? ''" :has-artwork="art?.hasArtwork ?? false" :version="art?.updatedAt" />
      <div class="flex items-center gap-2">
      <div class="min-w-0 flex-1">
        <p class="truncate text-xl font-semibold">{{ currentSong?.title ?? 'Nada en reproducción' }}</p>
        <p v-if="playError" role="alert" class="err truncate text-lg">No se pudo reproducir</p>
        <p v-else class="truncate text-lg text-fg-2">{{ currentSong?.artistName }}</p>
      </div>
      <FavoriteButton :song="currentSong" class="!size-11" />
      </div>
      <Scrubber />
      <PlayerControls large />
      <VolumeControl />
      <button type="button" class="btn self-center" aria-haspopup="dialog" @click="$emit('queue')"><ListMusic :size="18" :stroke-width="1.75" /> Cola</button>
    </div>
  </dialog>
</template>
