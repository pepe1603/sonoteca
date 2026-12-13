<script setup lang="ts">
import { Music } from 'lucide-vue-next'
import { placeholderColor } from '../utils/library'

const props = defineProps<{ id: string, title: string, hasArtwork: boolean, version?: string | number }>()

const failed = ref(false)
watch([() => props.id, () => props.version], () => { failed.value = false })
</script>

<template>
  <img v-if="hasArtwork && !failed" class="cover aspect-square w-full rounded-xl object-cover [:where(&)]:shadow-md" loading="lazy" alt="" :src="`/api/albums/${encodeURIComponent(id)}/artwork${version ? `?v=${encodeURIComponent(version)}` : ''}`" @error="failed = true">
  <div v-else class="cover flex aspect-square w-full items-center justify-center rounded-xl text-white/80 [:where(&)]:shadow-md" aria-hidden="true" :style="{ background: placeholderColor(id) }">
    <Music class="size-2/5" :stroke-width="1.75" />
  </div>
</template>
