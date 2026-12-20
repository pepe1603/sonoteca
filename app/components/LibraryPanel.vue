<script setup lang="ts">
import { CircleAlert, CircleCheck, Folder as FolderIcon, FolderPlus, Info, RefreshCw, Search, Trash2, TriangleAlert } from 'lucide-vue-next'
import type { MissingPreview } from '../../shared/types'
import { scanErrorMessage, scanSummary, type ScanResult } from '../utils/scan'

interface Folder { id: string, path: string, name: string | null, lastScannedAt: string | null }

const emit = defineEmits<{ scanned: [] }>()
const auth = useAuth()
const toast = useToast()

const folders = ref<Folder[]>([])
const roots = ref<string[]>([])
const excluded = ref(0)
const help = ref<HTMLDialogElement | null>(null)
const path = ref('')
const scanning = ref(false)
const loadError = ref('')
const preview = ref<MissingPreview | null>(null)
const checking = ref(false)
const cleaning = ref(false)
const busy = computed(() => scanning.value || checking.value || cleaning.value)
const note = 'flex items-start gap-2 px-4 py-2 text-sm lg:px-8'

async function findMissing() {
  checking.value = true
  preview.value = null
  try {
    preview.value = await $fetch<MissingPreview>('/api/library/missing')
  } catch (e) {
    auth.expire(e)
    toast.error('No se pudo comprobar la biblioteca.', findMissing)
  } finally {
    checking.value = false
  }
}

const pending = ref<{ title: string, text: string, confirmLabel: string, action: () => Promise<void> } | null>(null)

function askRemoveMissing() {
  const p = preview.value
  if (!p) return
  pending.value = {
    title: `¿Quitar ${p.missing.length} archivo(s) de la biblioteca?`,
    text: `Desaparecerán ${p.songsRemoved} canción(es), que salen de ${p.playlistsAffected} playlist(s) y del historial. No se borra ningún archivo del disco. Esta acción no se puede deshacer.`,
    confirmLabel: 'Quitar de la biblioteca',
    action: () => removeMissing(p),
  }
}

async function removeMissing(p: MissingPreview) {
  cleaning.value = true
  try {
    const r = await $fetch<{ removedFiles: number, removedSongs: number }>('/api/library/missing', {
      method: 'DELETE',
      body: { audioFileIds: p.missing.map(f => f.audioFileId) },
    })
    preview.value = null
    toast.success(`${r.removedFiles} archivo(s) quitados de la biblioteca, ${r.removedSongs} canción(es) eliminadas.`)
    emit('scanned')
  } catch (e) {
    auth.expire(e)
    const status = (e as { statusCode?: number }).statusCode
    if (status === 409) toast.warning('Ya hay un escaneo en curso.', () => removeMissing(p))
    else toast.error('No se pudo limpiar la biblioteca.', () => removeMissing(p))
  } finally {
    cleaning.value = false
    focusSearchButton()
  }
}

async function focusSearchButton() {
  await nextTick()
  document.getElementById('find-missing')?.focus()
}

async function load() {
  loadError.value = ''
  try {
    const r = await $fetch<{ folders: Folder[], roots: string[] }>('/api/folders')
    folders.value = r.folders
    roots.value = r.roots
    excluded.value = (await $fetch<{ count: number }>('/api/library/excluded')).count
  } catch (e) {
    auth.expire(e)
    loadError.value = 'No se pudo cargar la lista.'
  }
}

async function restoreExcluded() {
  try {
    const { restored } = await $fetch<{ restored: number }>('/api/library/excluded', { method: 'DELETE' })
    excluded.value = 0
    toast.success(`${restored} archivo(s) se volverán a incluir al re-escanear su carpeta.`)
    focusSearchButton()
  } catch (e) {
    auth.expire(e)
    toast.error('No se pudieron recuperar los archivos quitados.', restoreExcluded)
  }
}

async function run(url: string, body?: object) {
  scanning.value = true
  preview.value = null
  try {
    const r = await $fetch<ScanResult>(url, { method: 'POST', body })
    toast.success(scanSummary(r))
    path.value = ''
    await load()
    emit('scanned')
  } catch (e) {
    auth.expire(e)
    const status = (e as { statusCode?: number, status?: number }).statusCode ?? (e as { status?: number }).status
    toast[status === 409 ? 'warning' : 'error'](scanErrorMessage(status), () => run(url, body))
  } finally {
    scanning.value = false
  }
}

const add = () => run('/api/scan', { path: path.value.trim() })
const rescan = (f: Folder) => run(`/api/folders/${encodeURIComponent(f.id)}/scan`)

function askRemove(f: Folder) {
  pending.value = {
    title: `¿Quitar «${f.name ?? f.path}» de la lista?`,
    text: 'Las canciones y los archivos no se borran.',
    confirmLabel: 'Quitar carpeta',
    action: () => remove(f),
  }
}

async function remove(f: Folder) {
  try {
    await $fetch(`/api/folders/${encodeURIComponent(f.id)}`, { method: 'DELETE' })
    await load()
    toast.success('Carpeta quitada.')
    focusSearchButton()
  } catch (e) {
    auth.expire(e)
    toast.error('No se pudo quitar la carpeta.', () => remove(f))
  }
}

onMounted(load)
</script>

<template>
  <ConfirmDialog v-if="pending" :title="pending.title" :text="pending.text" :confirm-label="pending.confirmLabel" @confirm="pending.action()" @close="pending = null" />
  <form class="mx-4 flex flex-col gap-2 rounded-xl border border-line bg-surface p-4 lg:mx-8" @submit.prevent="add">
    <div class="flex items-center gap-1">
      <label for="folder-path" class="text-sm font-medium">Ruta de la carpeta</label>
      <button type="button" class="icon-btn !size-7" title="Cómo añadir una carpeta" aria-label="Cómo añadir una carpeta" aria-haspopup="dialog" @click="help?.showModal()">
        <Info :size="16" :stroke-width="1.75" aria-hidden="true" />
      </button>
    </div>
    <div class="flex flex-wrap gap-2">
      <input id="folder-path" v-model="path" class="input !w-auto flex-1 !bg-canvas" type="text" list="folder-roots" :placeholder="roots[0] ?? '/ruta/a/tu/música'" required>
      <datalist id="folder-roots"><option v-for="r in roots" :key="r" :value="r" /></datalist>
      <button type="submit" class="btn btn-accent" :disabled="busy || !path.trim()">
        <FolderPlus :size="16" :stroke-width="2" aria-hidden="true" /> Añadir carpeta
      </button>
    </div>
  </form>
  <dialog ref="help" class="sheet" aria-labelledby="folder-help-title">
    <h2 id="folder-help-title">Cómo añadir una carpeta</h2>
    <ol class="list-decimal space-y-2 pr-4 pl-9 text-sm text-fg-2">
      <li>En tu gestor de archivos, abre la carpeta de música. Pulsa <strong>Ctrl+L</strong> y copia la ruta. En otro sistema o en un NAS, usa la ruta del equipo donde corre la app.</li>
      <li>La ruta debe empezar por <strong>/</strong> y ser una carpeta, no un archivo. No uses <strong>~</strong>.</li>
      <li v-if="roots.length">Debe estar dentro de: <strong v-for="r in roots" :key="r" class="block break-all">{{ r }}</strong></li>
      <li v-else>Falta configurar <strong>LIBRARY_ROOTS</strong> en el archivo <strong>.env</strong>; sin eso no se puede añadir ninguna.</li>
      <li>Pega la ruta y pulsa <strong>Añadir carpeta</strong>. Se buscan archivos MP3, FLAC y M4A, también en las subcarpetas.</li>
      <li>Cuando agregues música nueva, pulsa <strong>Re-escanear</strong>.</li>
    </ol>
    <p class="px-4 pt-3 text-sm break-all text-fg-2">Ejemplo: <strong>{{ roots[0] ?? '/home/usuario/Música' }}/Rock</strong></p>
    <form method="dialog" class="form justify-end">
      <button type="submit" class="btn">Entendido</button>
    </form>
  </dialog>
  <p v-if="scanning" :class="note" class="text-fg-2" role="status">
    <RefreshCw :size="16" :stroke-width="2" class="mt-0.5 shrink-0 animate-spin" aria-hidden="true" /> Escaneando…
  </p>
  <p v-if="loadError" role="alert" :class="note" class="text-error">
    <CircleAlert :size="16" :stroke-width="2" class="mt-0.5 shrink-0" aria-hidden="true" /> {{ loadError }} <button type="button" class="btn" @click="load()">Reintentar</button>
  </p>
  <p v-else-if="!folders.length" class="msg">No hay carpetas registradas.</p>
  <ul v-else class="flex flex-col gap-2 px-4 py-3 lg:px-8">
    <li v-for="f in folders" :key="f.id" class="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-3">
      <FolderIcon :size="20" :stroke-width="1.75" class="shrink-0 text-accent" aria-hidden="true" />
      <div class="t basis-40"><strong>{{ f.name ?? f.path }}</strong><small>{{ f.path }}</small></div>
      <button type="button" class="btn" :disabled="busy" :aria-label="`Re-escanear ${f.name ?? f.path}`" @click="rescan(f)">
        <RefreshCw :size="16" :stroke-width="1.75" aria-hidden="true" /> Re-escanear
      </button>
      <button type="button" class="btn" :disabled="busy" :aria-label="`Quitar ${f.name ?? f.path}`" aria-haspopup="dialog" @click="askRemove(f)">
        <Trash2 :size="16" :stroke-width="1.75" aria-hidden="true" /> Quitar
      </button>
    </li>
  </ul>

  <div class="form">
    <button id="find-missing" type="button" class="btn" :disabled="busy" @click="findMissing">
      <Search :size="16" :stroke-width="2" aria-hidden="true" /> Buscar archivos que faltan
    </button>
    <button v-if="excluded" type="button" class="btn" :disabled="busy" @click="restoreExcluded">
      Volver a incluir archivos quitados ({{ excluded }})
    </button>
  </div>
  <p v-if="checking" :class="note" class="text-fg-2" role="status">Comprobando archivos…</p>
  <p v-else-if="cleaning" :class="note" class="text-fg-2" role="status">Quitando…</p>
  <template v-if="preview">
    <p v-if="preview.unknown.length" role="alert" :class="note" class="text-warning">
      <TriangleAlert :size="16" :stroke-width="2" class="mt-0.5 shrink-0" aria-hidden="true" />
      {{ preview.unknown.length }} archivo(s) no se pueden comprobar (disco desconectado, carpeta vacía o inaccesible) y no se quitarán. Conecta el disco, o borra la carpeta si quedó vacía, y vuelve a buscar.
    </p>
    <p v-if="!preview.missing.length" :class="note" class="text-success" role="status">
      <CircleCheck :size="16" :stroke-width="2" class="mt-0.5 shrink-0" aria-hidden="true" /> No hay archivos que quitar.
    </p>
    <template v-else>
      <p :class="note" class="text-warning" role="status">
        <TriangleAlert :size="16" :stroke-width="2" class="mt-0.5 shrink-0" aria-hidden="true" />
        Faltan {{ preview.missing.length }} archivo(s). Desaparecerían del todo {{ preview.songsRemoved }} canción(es), presentes en {{ preview.playlistsAffected }} playlist(s). Si moviste archivos, re-escanea su carpeta nueva antes de limpiar para conservar playlists e historial.
      </p>
      <ul class="list">
        <li v-for="m in preview.missing" :key="m.audioFileId" class="flex flex-col px-2 py-2">
          <strong class="truncate text-sm font-medium">{{ m.title }}</strong>
          <small class="break-all text-xs text-fg-2">{{ m.path }}</small>
        </li>
      </ul>
      <div class="form">
        <button type="button" class="btn btn-accent" :disabled="busy" aria-haspopup="dialog" @click="askRemoveMissing">
          <Trash2 :size="16" :stroke-width="2" aria-hidden="true" /> Quitar {{ preview.missing.length }} de la biblioteca
        </button>
      </div>
    </template>
  </template>

  <DuplicatesPanel @changed="emit('scanned')" />
</template>
