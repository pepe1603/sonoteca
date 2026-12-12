<script setup lang="ts">
import { initialOf, placeholderColor } from '../utils/library'

defineProps<{ id: string, title: string, hasArtwork: boolean, version?: string | number }>()
</script>

<template>
  <img v-if="hasArtwork" class="cover" loading="lazy" alt="" :src="`/api/albums/${encodeURIComponent(id)}/artwork${version ? `?v=${encodeURIComponent(version)}` : ''}`">
  <div v-else class="cover ph" aria-hidden="true" :style="{ background: placeholderColor(id) }">{{ initialOf(title) }}</div>
</template>
