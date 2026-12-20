<script setup lang="ts">
import { CircleCheck, Copy, Trash2, TriangleAlert } from 'lucide-vue-next'
import type { DupGroup, DupItem, DuplicatesResult } from '../../shared/types'
import { formatBytes, formatDuration } from '../utils/format'

const emit = defineEmits<{ changed: [] }>()
const auth = useAuth()
const toast = useToast()
const player = usePlayer()
const { removed } = useSongMenu()

const result = ref<DuplicatesResult | null>(null)
const selected = ref(new Set<string>())
const checking = ref(false)
const busy = ref(false)
const error = ref('')
const dialog = ref<HTMLDialogElement | null>(null)
const MESSAGES: Record<number, string> = {
  400: 'Los grupos han cambiado. Vuelve a buscar duplicados.',
  403: 'Algún archivo está fuera de tus carpetas de música (LIBRARY_ROOTS).',
  409: 'Hay un escaneo en curso.',
  422: 'No se puede acceder a algún archivo. Comprueba que el disco esté conectado.',
}

const key = (item: DupItem) => item.files[0]!.audioFileId
const groups = computed(() => result.value ? [...result.value.identical, ...result.value.similar] : [])
const items = computed(() => groups.value.flatMap(g => g.items).filter(i => selected.value.has(key(i))))
const files = computed(() => items.value.flatMap(i => i.files))
const bytes = computed(() => files.value.reduce((n, f) => n + f.fileSize, 0))
const isLast = (g: DupGroup, item: DupItem) => !selected.value.has(key(item)) && g.items.filter(i => !selected.value.has(key(i))).length === 1

function toggle(item: DupItem) {
  const next = new Set(selected.value)
  if (!next.delete(key(item))) next.add(key(item))
  selected.value = next
}

async function find() {
  checking.value = true
  error.value = ''
  try {
    result.value = await $fetch<DuplicatesResult>('/api/library/duplicates')
    selected.value = new Set(result.value.identical.flatMap(g => g.items.filter(i => !i.keep).map(key)))
  } catch (e) {
    auth.expire(e)
    toast.error('No se pudieron buscar duplicados.', find)
  } finally {
    checking.value = false
  }
}

async function remove(fromDisk: boolean) {
  busy.value = true
  error.value = ''
  const ids = files.value.map(f => f.audioFileId)
  try {
    const res = await $fetch<{ audioFileIds: string[] }>('/api/library/duplicates', { method: 'DELETE', body: { audioFileIds: ids, fromDisk } })
    player.forget(res.audioFileIds)
    removed.value = res.audioFileIds
    toast.success(fromDisk ? `${ids.length} archivo(s) eliminados del disco.` : `${ids.length} archivo(s) quitados de la biblioteca.`)
    dialog.value?.close()
    emit('changed')
    await find()
  } catch (e) {
    auth.expire(e)
    error.value = MESSAGES[(e as { statusCode?: number }).statusCode ?? 0] ?? 'No se pudo quitar.'
  } finally {
    busy.value = false
  }
}

function ask() {
  error.value = ''
  dialog.value?.showModal()
}

const detail = (f: DupItem['files'][number]) => [f.format.toUpperCase(), f.bitrate ? `${Math.round(f.bitrate / 1000)} kbps` : '', formatBytes(f.fileSize), formatDuration(f.durationMs)].filter(Boolean).join(' · ')
const note = 'flex items-start gap-2 px-4 py-2 text-sm lg:px-8'
</script>

<template>
  <div class="form">
    <button id="find-duplicates" type="button" class="btn" :disabled="checking || busy" @click="find">
      <Copy :size="16" :stroke-width="2" aria-hidden="true" /> Buscar duplicados
    </button>
  </div>
  <p v-if="checking" :class="note" class="text-fg-2" role="status">Buscando duplicados…</p>
  <template v-else-if="result">
    <p v-if="!groups.length" :class="note" class="text-success" role="status">
      <CircleCheck :size="16" :stroke-width="2" class="mt-0.5 shrink-0" aria-hidden="true" /> No hay duplicados.
    </p>
    <template v-else>
      <template v-for="section in [
        { id: 'identical', title: 'Copias idénticas', text: `Mismo archivo repetido. Quitar las marcadas liberaría ${formatBytes(result.reclaimableBytes)}. Ya se muestran una sola vez en las listas.`, list: result.identical },
        { id: 'similar', title: 'Posibles duplicados', text: 'Mismo título y artista, y duración casi igual, pero archivos distintos. Pueden ser versiones diferentes (en vivo, remix): revisa antes de marcar. Al quitar una canción se pierden sus playlists, favoritos e historial.', list: result.similar },
      ]" :key="section.id">
        <template v-if="section.list.length">
          <h3 class="px-4 pt-4 text-base font-semibold lg:px-8">{{ section.title }} ({{ section.list.length }})</h3>
          <p :class="note" class="text-fg-2">{{ section.text }}</p>
          <ul class="list">
            <li v-for="g in section.list" :key="g.id" class="px-2 py-2">
              <strong class="block truncate text-sm font-medium">{{ g.title }}<span v-if="g.artistName" class="font-normal text-fg-2"> · {{ g.artistName }}</span></strong>
              <ul>
                <li v-for="item in g.items" :key="key(item)">
                  <label class="flex items-start gap-2 rounded-md px-2 py-1.5 hover:bg-surface" :class="isLast(g, item) && 'opacity-80'">
                    <input type="checkbox" class="mt-1 size-4 shrink-0 accent-[var(--accent)]" :checked="selected.has(key(item))" :disabled="busy || isLast(g, item)" :aria-label="`Quitar ${item.files[0]!.path}`" @change="toggle(item)">
                    <span class="min-w-0 flex-1">
                      <span class="block text-xs text-fg-2">
                        {{ detail(item.files[0]!) }}<template v-if="item.files.length > 1"> · {{ item.files.length }} copias</template><template v-if="item.albumTitle"> · {{ item.albumTitle }}</template>
                        <strong v-if="isLast(g, item)" class="ml-1 text-success">Se conserva</strong>
                      </span>
                      <small v-for="f in item.files" :key="f.audioFileId" class="block break-all text-xs text-fg-3">{{ f.path }}</small>
                    </span>
                  </label>
                </li>
              </ul>
            </li>
          </ul>
        </template>
      </template>
      <div class="form">
        <button type="button" class="btn btn-accent" :disabled="busy || !files.length" aria-haspopup="dialog" @click="ask">
          <Trash2 :size="16" :stroke-width="2" aria-hidden="true" /> Quitar {{ files.length }} archivo(s)
        </button>
      </div>
    </template>
  </template>

  <dialog ref="dialog" class="sheet" aria-labelledby="dup-title" aria-describedby="dup-text" @cancel="busy && $event.preventDefault()">
    <h2 id="dup-title">¿Quitar {{ files.length }} archivo(s) duplicados?</h2>
    <div id="dup-text" class="px-4 text-sm text-fg-2">
      <p>«Quitar de la biblioteca» conserva los archivos y el escaneo los ignorará. «Eliminar del disco» los borra para siempre y libera {{ formatBytes(bytes) }}.</p>
    </div>
    <p v-if="error" role="alert" class="msg err flex items-start gap-2"><TriangleAlert :size="16" :stroke-width="2" class="mt-0.5 shrink-0" aria-hidden="true" />{{ error }}</p>
    <div class="form justify-end">
      <button type="button" class="btn" autofocus :disabled="busy" @click="dialog?.close()">Cancelar</button>
      <button type="button" class="btn" :disabled="busy" @click="remove(false)">Quitar de la biblioteca</button>
      <button type="button" class="btn text-error" :disabled="busy" @click="remove(true)">
        <Trash2 :size="16" :stroke-width="1.75" aria-hidden="true" /> Eliminar del disco
      </button>
    </div>
  </dialog>
</template>
