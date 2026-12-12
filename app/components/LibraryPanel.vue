<script setup lang="ts">
import { scanErrorMessage, scanSummary, type ScanResult } from '../utils/scan'

interface Folder { id: string, path: string, name: string | null, lastScannedAt: string | null }

const emit = defineEmits<{ scanned: [] }>()
const auth = useAuth()

const folders = ref<Folder[]>([])
const roots = ref<string[]>([])
const path = ref('')
const scanning = ref(false)
const loadError = ref('')
const error = ref('')
const result = ref('')

async function load() {
  loadError.value = ''
  try {
    const r = await $fetch<{ folders: Folder[], roots: string[] }>('/api/folders')
    folders.value = r.folders
    roots.value = r.roots
  } catch (e) {
    auth.expire(e)
    loadError.value = 'No se pudo cargar la lista.'
  }
}

async function run(url: string, body?: object) {
  scanning.value = true
  error.value = ''
  result.value = ''
  try {
    const r = await $fetch<ScanResult>(url, { method: 'POST', body })
    result.value = scanSummary(r)
    path.value = ''
    await load()
    emit('scanned')
  } catch (e) {
    auth.expire(e)
    error.value = scanErrorMessage((e as { statusCode?: number, status?: number }).statusCode ?? (e as { status?: number }).status)
  } finally {
    scanning.value = false
  }
}

const add = () => run('/api/scan', { path: path.value.trim() })
const rescan = (f: Folder) => run(`/api/folders/${encodeURIComponent(f.id)}/scan`)

async function remove(f: Folder) {
  if (!confirm(`¿Quitar "${f.name ?? f.path}" de la lista? Las canciones y los archivos no se borran.`)) return
  error.value = ''
  result.value = ''
  try {
    await $fetch(`/api/folders/${encodeURIComponent(f.id)}`, { method: 'DELETE' })
    await load()
  } catch (e) {
    auth.expire(e)
    error.value = 'No se pudo quitar la carpeta.'
  }
}

onMounted(load)
</script>

<template>
  <form class="form" @submit.prevent="add">
    <label for="folder-path">Ruta de la carpeta</label>
    <input id="folder-path" v-model="path" type="text" list="folder-roots" :placeholder="roots[0] ?? '/ruta/a/tu/música'" required>
    <datalist id="folder-roots"><option v-for="r in roots" :key="r" :value="r" /></datalist>
    <button type="submit" :disabled="scanning || !path.trim()">Añadir carpeta</button>
  </form>
  <p v-if="scanning" class="msg lib-msg" role="status">Escaneando…</p>
  <p v-else-if="result" class="msg lib-msg" role="status">{{ result }}</p>
  <p v-if="error" role="alert" class="msg lib-msg err">{{ error }}</p>
  <p v-if="loadError" role="alert" class="msg err">{{ loadError }} <button type="button" @click="load()">Reintentar</button></p>
  <p v-else-if="!folders.length" class="msg">No hay carpetas registradas.</p>
  <ul v-else class="list">
    <li v-for="f in folders" :key="f.id" class="songrow">
      <div class="t lib-info"><strong>{{ f.name ?? f.path }}</strong><small>{{ f.path }}</small></div>
      <button type="button" class="back" :disabled="scanning" :aria-label="`Re-escanear ${f.name ?? f.path}`" @click="rescan(f)">Re-escanear</button>
      <button type="button" class="back" :disabled="scanning" :aria-label="`Quitar ${f.name ?? f.path}`" @click="remove(f)">Quitar</button>
    </li>
  </ul>
</template>

<style scoped>
.lib-msg { padding: .5rem 1rem; text-align: left; }
.lib-info { padding: .6rem 1rem; }
</style>
