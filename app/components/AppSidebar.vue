<script setup lang="ts">
import { Clock, Star, House, Disc3, FolderOpen, ListMusic, MicVocal, Music, Plus, Search, Tags } from 'lucide-vue-next'

defineProps<{ tab: string, playlistId: string | null, hint: string }>()
defineEmits<{ go: [tab: 'home' | 'recent' | 'favorites' | 'songs' | 'albums' | 'artists' | 'genres' | 'library'], open: [playlistId: string | null], create: [] }>()
const q = defineModel<string>('q', { required: true })

const { playlists } = usePlaylists()
const NAV = [
  { id: 'home', label: 'Inicio', icon: House },
  { id: 'recent', label: 'Recientes', icon: Clock },
  { id: 'favorites', label: 'Favoritos', icon: Star },
  { id: 'songs', label: 'Canciones', icon: Music },
  { id: 'albums', label: 'Álbumes', icon: Disc3 },
  { id: 'artists', label: 'Artistas', icon: MicVocal },
  { id: 'genres', label: 'Géneros', icon: Tags },
  { id: 'library', label: 'Biblioteca / Carpetas', icon: FolderOpen },
] as const
const item = 'flex w-full items-center gap-3 rounded-lg px-3 py-1.5 text-left text-sm transition-colors hover:bg-elevated'
</script>

<template>
  <aside class="glass w-[250px] shrink-0 flex-col gap-3 border-r border-line bg-sidebar p-3">
    <p class="flex items-center gap-2 px-3 pt-2 text-lg font-bold tracking-tight"><img src="/favicon.svg" alt="" class="size-6">Sonoteca</p>
    <div class="relative">
      <Search :size="15" :stroke-width="2" class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-3" aria-hidden="true" />
      <input v-model="q" data-search type="search" class="input !pl-8" :placeholder="hint || 'Buscar (Ctrl K)'" :aria-label="hint || 'Buscar'" aria-keyshortcuts="Control+K Meta+K" @focus="!hint && $emit('go', 'songs')">
    </div>
    <nav aria-label="Secciones" class="flex flex-col gap-0.5">
      <button v-for="n in NAV" :key="n.id" type="button" :class="[item, tab === n.id && 'bg-accent-soft font-semibold']" :aria-current="tab === n.id ? 'page' : undefined" @click="$emit('go', n.id)">
        <component :is="n.icon" :size="17" :stroke-width="1.75" class="text-accent" aria-hidden="true" />{{ n.label }}
      </button>
    </nav>
    <div class="flex items-center justify-between pl-3 pt-2">
      <button type="button" class="text-xs font-semibold uppercase tracking-wide text-fg-3 hover:text-fg" @click="$emit('open', null)">Playlists</button>
      <button type="button" class="icon-btn !size-7" aria-label="Nueva playlist" @click="$emit('create')"><Plus :size="16" :stroke-width="2" /></button>
    </div>
    <ul class="min-h-0 flex-1 overflow-y-auto">
      <li v-for="p in playlists" :key="p.id">
        <button type="button" :class="[item, tab === 'playlists' && playlistId === p.id && 'bg-accent-soft font-semibold']" @click="$emit('open', p.id)">
          <ListMusic :size="17" :stroke-width="1.75" class="shrink-0 text-fg-3" aria-hidden="true" /><span class="truncate">{{ p.name }}</span>
        </button>
      </li>
    </ul>
  </aside>
</template>
