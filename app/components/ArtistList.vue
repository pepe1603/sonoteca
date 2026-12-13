<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import { initialOf, placeholderColor } from '../utils/library'

export interface ArtistItem { id: string, name: string, albumCount: number, songCount: number }

defineProps<{ artists: ArtistItem[] }>()
defineEmits<{ open: [artist: ArtistItem] }>()
</script>

<template>
  <ul class="list">
    <li v-for="a in artists" :key="a.id">
      <button type="button" class="row" @click="$emit('open', a)">
        <span class="flex size-11 shrink-0 items-center justify-center rounded-full font-semibold text-white" aria-hidden="true" :style="{ background: placeholderColor(a.id) }">{{ initialOf(a.name) }}</span>
        <span class="t">
          <strong>{{ a.name }}</strong>
          <small>{{ a.albumCount }} {{ a.albumCount === 1 ? 'álbum' : 'álbumes' }} · {{ a.songCount }} {{ a.songCount === 1 ? 'canción' : 'canciones' }}</small>
        </span>
        <ChevronRight :size="18" :stroke-width="1.75" class="shrink-0 text-fg-3" aria-hidden="true" />
      </button>
    </li>
  </ul>
</template>
