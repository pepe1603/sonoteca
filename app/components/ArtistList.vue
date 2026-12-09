<script setup lang="ts">
export interface ArtistItem { id: string, name: string, albumCount: number, songCount: number }

defineProps<{ artists: ArtistItem[] }>()
defineEmits<{ open: [artist: ArtistItem] }>()
</script>

<template>
  <ul class="list">
    <li v-for="a in artists" :key="a.id">
      <button type="button" class="row" @click="$emit('open', a)">
        <span class="t"><strong>{{ a.name }}</strong></span>
        <small>{{ a.albumCount }} {{ a.albumCount === 1 ? 'álbum' : 'álbumes' }} · {{ a.songCount }} {{ a.songCount === 1 ? 'canción' : 'canciones' }}</small>
      </button>
    </li>
  </ul>
</template>
