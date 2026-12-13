<script setup lang="ts">
import type { MissingPreview } from '../../shared/types'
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
const preview = ref<MissingPreview | null>(null)
const checking = ref(false)
const cleaning = ref(false)
const missingError = ref('')
const cleaned = ref('')
const busy = computed(() => scanning.value || checking.value || cleaning.value)

async function findMissing() {
  checking.value = true
  missingError.value = ''
  cleaned.value = ''
  preview.value = null
  try {
    preview.value = await $fetch<MissingPreview>('/api/library/missing')
  } catch (e) {
    auth.expire(e)
    missingError.value = 'No se pudo comprobar la biblioteca.'
  } finally {
    checking.value = false
  }
}

async function removeMissing() {
  const p = preview.value
  if (!p || !confirm(`¿Quitar ${p.missing.length} archivo(s) de la biblioteca? Desaparecerán ${p.songsRemoved} canción(es), que salen de ${p.playlistsAffected} playlist(s) y del historial. No se borra ningún archivo del disco. Esta acción no se puede deshacer.`)) return
  cleaning.value = true
  missingError.value = ''
  try {
    const r = await $fetch<{ removedFiles: number, removedSongs: number }>('/api/library/missing', {
      method: 'DELETE',
      body: { audioFileIds: p.missing.map(f => f.audioFileId) },
    })
    preview.value = null
    cleaned.value = `${r.removedFiles} archivo(s) quitados de la biblioteca, ${r.removedSongs} canción(es) eliminadas.`
    emit('scanned')
  } catch (e) {
    auth.expire(e)
    const status = (e as { statusCode?: number }).statusCode
    missingError.value = status === 409 ? 'Ya hay un escaneo en curso.' : 'No se pudo limpiar la biblioteca.'
  } finally {
    cleaning.value = false
  }
}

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
  preview.value = null
  cleaned.value = ''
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
    <button type="submit" :disabled="busy || !path.trim()">Añadir carpeta</button>
  </form>
  <p v-if="scanning" class="msg lib-msg" role="status">Escaneando…</p>
  <p v-else-if="result" class="msg lib-msg" role="status">{{ result }}</p>
  <p v-if="error" role="alert" class="msg lib-msg err">{{ error }}</p>
  <p v-if="loadError" role="alert" class="msg err">{{ loadError }} <button type="button" @click="load()">Reintentar</button></p>
  <p v-else-if="!folders.length" class="msg">No hay carpetas registradas.</p>
  <ul v-else class="list">
    <li v-for="f in folders" :key="f.id" class="songrow">
      <div class="t lib-info"><strong>{{ f.name ?? f.path }}</strong><small>{{ f.path }}</small></div>
      <button type="button" class="back" :disabled="busy" :aria-label="`Re-escanear ${f.name ?? f.path}`" @click="rescan(f)">Re-escanear</button>
      <button type="button" class="back" :disabled="busy" :aria-label="`Quitar ${f.name ?? f.path}`" @click="remove(f)">Quitar</button>
    </li>
  </ul>

  <div class="form">
    <button type="button" :disabled="busy" @click="findMissing">Buscar archivos que faltan</button>
  </div>
  <p v-if="checking" class="msg lib-msg" role="status">Comprobando archivos…</p>
  <p v-else-if="cleaning" class="msg lib-msg" role="status">Quitando…</p>
  <p v-else-if="cleaned" class="msg lib-msg" role="status">{{ cleaned }}</p>
  <p v-if="missingError" role="alert" class="msg lib-msg err">{{ missingError }}</p>
  <template v-if="preview">
    <p v-if="preview.unknown.length" role="alert" class="msg lib-msg err">
      {{ preview.unknown.length }} archivo(s) no se pueden comprobar (disco desconectado, carpeta vacía o inaccesible) y no se quitarán. Conecta el disco, o borra la carpeta si quedó vacía, y vuelve a buscar.
    </p>
    <p v-if="!preview.missing.length" class="msg lib-msg" role="status">No hay archivos que quitar.</p>
    <template v-else>
      <p class="msg lib-msg" role="status">
        Faltan {{ preview.missing.length }} archivo(s). Desaparecerían del todo {{ preview.songsRemoved }} canción(es), presentes en {{ preview.playlistsAffected }} playlist(s). Si moviste archivos, re-escanea su carpeta nueva antes de limpiar para conservar playlists e historial.
      </p>
      <ul class="list">
        <li v-for="m in preview.missing" :key="m.audioFileId" class="t lib-info lib-path"><strong>{{ m.title }}</strong><small>{{ m.path }}</small></li>
      </ul>
      <div class="form">
        <button type="button" :disabled="busy" @click="removeMissing">Quitar {{ preview.missing.length }} de la biblioteca</button>
      </div>
    </template>
  </template>
</template>

<style scoped>
.lib-msg { padding: .5rem 1rem; text-align: left; }
.lib-info { padding: .6rem 1rem; }
.lib-path small { white-space: normal; overflow-wrap: anywhere; }
</style>
