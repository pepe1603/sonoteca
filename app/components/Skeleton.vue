<script setup lang="ts">
defineProps<{ grid?: boolean }>()
</script>

<template>
  <div role="status">
    <span class="sr-only">Cargando…</span>
    <div v-if="grid" aria-hidden="true" class="grid grid-cols-2 gap-4 px-4 py-3 sm:grid-cols-3 lg:grid-cols-4 lg:px-8 xl:grid-cols-5">
      <div v-for="i in 10" :key="i" class="animate-pulse">
        <div class="aspect-square rounded-xl bg-surface" />
        <div class="mt-2 h-3 w-3/4 rounded bg-surface" />
      </div>
    </div>
    <div v-else aria-hidden="true" class="px-4 lg:px-8">
      <div v-for="i in 8" :key="i" class="flex animate-pulse items-center gap-3 py-2">
        <div class="size-10 rounded-md bg-surface" />
        <div class="flex-1">
          <div class="h-3 w-1/2 rounded bg-surface" />
          <div class="mt-2 h-2.5 w-1/3 rounded bg-surface" />
        </div>
      </div>
    </div>
  </div>
</template>
