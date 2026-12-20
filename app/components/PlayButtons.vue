<script setup lang="ts">
import { Play, Shuffle } from 'lucide-vue-next'
import type { PlayerSong } from '../composables/usePlayer'

const props = defineProps<{ songs: PlayerSong[], playlistId?: string, disabled?: boolean, loadAll?: () => Promise<PlayerSong[]> }>()
const player = usePlayer()
const auth = useAuth()
const toast = useToast()
const loading = ref(false)
const empty = computed(() => props.disabled || loading.value || !props.songs.some(s => s.audioFileId))

async function start(random: boolean) {
  if (!props.loadAll) return player.playAll(props.songs, random, props.playlistId)
  loading.value = true
  try {
    player.playAll(await props.loadAll(), random, undefined, true)
  } catch (e) {
    auth.expire(e)
    toast.error('No se pudo cargar toda la biblioteca.', () => start(random))
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex gap-2 max-sm:[&>button]:flex-1">
    <button type="button" class="btn btn-accent" :disabled="empty" @click="start(false)">
      <Play :size="16" :stroke-width="2" fill="currentColor" aria-hidden="true" /> {{ loading ? 'Cargando…' : 'Reproducir' }}
    </button>
    <button type="button" class="btn btn-soft" :disabled="empty" @click="start(true)">
      <Shuffle :size="16" :stroke-width="2" aria-hidden="true" /> Aleatorio
    </button>
  </div>
</template>
