<script setup lang="ts">
export interface AlbumItem { id: string, title: string, artistName: string | null, songCount: number, hasArtwork: boolean, updatedAt?: string }

defineProps<{ albums: AlbumItem[] }>()
defineEmits<{ open: [album: AlbumItem] }>()
</script>

<template>
  <ul class="grid">
    <li v-for="a in albums" :key="a.id">
      <button type="button" class="card" @click="$emit('open', a)">
        <Cover :id="a.id" :title="a.title" :has-artwork="a.hasArtwork" :version="a.updatedAt" />
        <strong>{{ a.title }}</strong>
        <small>{{ a.artistName }}</small>
        <small>{{ a.songCount }} {{ a.songCount === 1 ? 'canción' : 'canciones' }}</small>
      </button>
    </li>
  </ul>
</template>
