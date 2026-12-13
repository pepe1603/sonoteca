<script setup lang="ts">
import { Play } from 'lucide-vue-next'
import type { PlayerSong } from '../composables/usePlayer'
import { byTrack } from '../utils/library'

export interface AlbumItem { id: string, title: string, artistName: string | null, songCount: number, hasArtwork: boolean, updatedAt?: string }

withDefaults(defineProps<{ albums: AlbumItem[], view?: 'grid' | 'list' }>(), { view: 'grid' })
defineEmits<{ open: [album: AlbumItem] }>()

const player = usePlayer()
const auth = useAuth()
const error = ref('')
let req = 0

async function playAlbum(album: AlbumItem) {
  const id = ++req
  error.value = ''
  try {
    const list = byTrack(await $fetch<PlayerSong[]>('/api/songs', { query: { albumId: album.id, limit: 500 } }))
    if (id !== req || !list.length) return
    player.setQueue(list)
    player.play(list[0]!)
  } catch (e) {
    auth.expire(e)
    if (id === req) error.value = `No se pudo reproducir ${album.title}.`
  }
}
</script>

<template>
  <div>
    <p v-if="error" role="alert" class="msg err">{{ error }}</p>
    <ul v-if="view === 'grid'" class="grid grid-cols-2 gap-4 px-4 py-3 sm:grid-cols-3 lg:grid-cols-4 lg:px-8 xl:grid-cols-5">
      <li v-for="a in albums" :key="a.id" class="group relative min-w-0">
        <button type="button" class="flex w-full min-w-0 flex-col rounded-xl text-left" @click="$emit('open', a)">
          <Cover :id="a.id" :title="a.title" :has-artwork="a.hasArtwork" :version="a.updatedAt" />
          <strong class="mt-2 w-full truncate text-sm font-medium">{{ a.title }}</strong>
          <small class="w-full truncate text-xs text-fg-2">{{ a.artistName }}</small>
          <small class="text-xs text-fg-3">{{ a.songCount }} {{ a.songCount === 1 ? 'canción' : 'canciones' }}</small>
        </button>
        <div class="pointer-events-none absolute inset-x-0 top-0 flex aspect-square items-end justify-end p-2">
          <button type="button" class="pointer-events-auto flex size-10 items-center justify-center rounded-full bg-accent text-white opacity-0 shadow-lg transition group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-accent-hover active:scale-95 [@media(hover:none)]:opacity-100" :aria-label="`Reproducir ${a.title}`" @click="playAlbum(a)">
            <Play :size="18" :stroke-width="2" fill="currentColor" aria-hidden="true" />
          </button>
        </div>
      </li>
    </ul>
    <ul v-else class="list">
      <li v-for="a in albums" :key="a.id" class="flex items-center gap-1">
        <button type="button" class="row flex-1" @click="$emit('open', a)">
          <Cover class="!w-10 shrink-0 !rounded-md" :id="a.id" :title="a.title" :has-artwork="a.hasArtwork" :version="a.updatedAt" />
          <span class="t"><strong>{{ a.title }}</strong><small>{{ a.artistName }}</small></span>
          <span class="meta shrink-0">{{ a.songCount }} {{ a.songCount === 1 ? 'canción' : 'canciones' }}</span>
        </button>
        <button type="button" class="icon-btn" :aria-label="`Reproducir ${a.title}`" @click="playAlbum(a)">
          <Play :size="16" :stroke-width="2" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </div>
</template>
