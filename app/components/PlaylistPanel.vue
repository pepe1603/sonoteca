<script setup lang="ts">
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ListMusic, Pencil, Plus, Trash2, X } from 'lucide-vue-next'
import type { Playlist } from '../composables/usePlaylists'
import { moveEntry, toPlayerSong, type PlaylistEntry } from '../utils/playlist'

const player = usePlayer()
const auth = useAuth()
const { currentSong } = player
const { playlists, loadPlaylists } = usePlaylists()

const openId = defineModel<string | null>('openId')
const selected = computed(() => playlists.value.find(p => p.id === openId.value) ?? null)
const entries = ref<PlaylistEntry[]>([])
const loading = ref(true)
const busy = ref(false)
const loadError = ref('')
const error = ref('')
const newName = ref('')
const editName = ref<string | null>(null)
const renameDialog = ref<HTMLDialogElement | null>(null)
const songs = computed(() => entries.value.map(toPlayerSong))
let req = 0

async function load() {
  const id = ++req
  const open = selected.value
  loading.value = true
  loadError.value = ''
  error.value = ''
  try {
    if (open) {
      const list = await $fetch<PlaylistEntry[]>(`/api/playlists/${open.id}/songs`)
      if (id !== req) return
      setEntries(list)
    } else {
      await loadPlaylists()
      if (id !== req) return
      if (selected.value) return load()
      if (openId.value) openId.value = null
    }
  } catch (e) {
    auth.expire(e)
    if (id === req) loadError.value = open ? 'No se pudieron cargar las canciones.' : 'No se pudo cargar la lista.'
  } finally {
    if (id === req) loading.value = false
  }
}

function setEntries(list: PlaylistEntry[]) {
  entries.value = list
  selected.value!.songCount = list.length
  player.syncPlaylist(selected.value!.id, songs.value.filter(s => s.audioFileId))
}

watch(openId, () => {
  entries.value = []
  editName.value = null
  deleting.value = null
  load()
})

async function run(message: string, action: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await action()
  } catch (e) {
    auth.expire(e)
    error.value = message
  } finally {
    busy.value = false
  }
}

function create() {
  if (!newName.value.trim()) return
  run('No se pudo crear la playlist.', async () => {
    const created = await $fetch<Playlist>('/api/playlists', { method: 'POST', body: { name: newName.value } })
    playlists.value.push({ id: created.id, name: created.name, songCount: 0 })
    newName.value = ''
  })
}

async function startRename() {
  error.value = ''
  editName.value = selected.value!.name
  await nextTick()
  renameDialog.value?.showModal()
  focus('rename-input')
}

function stopRename() {
  editName.value = null
  focus('rename-button')
}

function rename() {
  const playlist = selected.value!
  if (!editName.value?.trim()) return
  run('No se pudo renombrar la playlist.', async () => {
    const updated = await $fetch<Playlist>(`/api/playlists/${playlist.id}`, { method: 'PATCH', body: { name: editName.value } })
    playlist.name = updated.name
    if (selected.value?.id === playlist.id) stopRename()
  })
}

const deleting = ref<Playlist | null>(null)
const deleteDialog = ref<HTMLDialogElement | null>(null)

async function askDestroy() {
  deleting.value = selected.value
  await nextTick()
  deleteDialog.value?.showModal()
}

function destroy() {
  const playlist = deleting.value!
  deleteDialog.value?.close()
  run('No se pudo borrar la playlist.', async () => {
    await $fetch(`/api/playlists/${playlist.id}`, { method: 'DELETE' })
    player.syncPlaylist(playlist.id, [])
    playlists.value = playlists.value.filter(p => p.id !== playlist.id)
    openId.value = null
    focus('new-playlist')
  })
}

async function focus(...ids: string[]) {
  await nextTick()
  ids.map(id => document.getElementById(id)).find(el => el && !(el as HTMLButtonElement).disabled)?.focus()
}

function move(index: number, delta: -1 | 1) {
  const playlist = selected.value!
  const entry = entries.value[index]!
  run('No se pudo reordenar la playlist.', async () => {
    const entryIds = moveEntry(entries.value, index, delta).map(e => e.id)
    const list = await $fetch<PlaylistEntry[]>(`/api/playlists/${playlist.id}/songs`, { method: 'PATCH', body: { entryIds } })
    if (selected.value?.id !== playlist.id) return
    setEntries(list)
    const [same, other] = delta < 0 ? ['up', 'down'] : ['down', 'up']
    focus(`${same}-${entry.id}`, `${other}-${entry.id}`)
  })
}

function remove(index: number) {
  const playlist = selected.value!
  const entry = entries.value[index]!
  run('No se pudo quitar la canción.', async () => {
    await $fetch(`/api/playlists/${playlist.id}/songs/${entry.id}`, { method: 'DELETE' })
    if (selected.value?.id !== playlist.id) return
    setEntries(entries.value.filter(e => e.id !== entry.id))
    const next = entries.value[Math.min(index, entries.value.length - 1)]
    focus(next ? `remove-${next.id}` : 'playlist-back')
  })
}

onMounted(load)
</script>

<template>
  <div>
    <template v-if="selected">
      <div class="flex items-center gap-3 px-4 lg:px-8">
        <button id="playlist-back" type="button" class="btn !py-1.5" @click="openId = null">
          <ChevronLeft :size="16" :stroke-width="2" aria-hidden="true" /> Volver
        </button>
        <h2 class="min-w-0 flex-1 truncate text-xl font-bold tracking-tight">{{ selected.name }}</h2>
      </div>
      <div class="form">
        <button id="rename-button" type="button" class="btn" aria-haspopup="dialog" aria-label="Renombrar playlist" @click="startRename">
          <Pencil :size="16" :stroke-width="1.75" aria-hidden="true" /> Renombrar
        </button>
        <button type="button" class="btn" aria-label="Borrar playlist" aria-haspopup="dialog" :disabled="busy" @click="askDestroy">
          <Trash2 :size="16" :stroke-width="1.75" aria-hidden="true" /> Borrar
        </button>
      </div>
      <dialog v-if="editName !== null" ref="renameDialog" class="sheet" aria-labelledby="rename-title" @close="stopRename">
        <h2 id="rename-title">Renombrar playlist</h2>
        <form class="form" @submit.prevent="rename">
          <input id="rename-input" v-model="editName" class="input" required aria-label="Nuevo nombre de la playlist">
          <button type="submit" class="btn btn-accent" :disabled="busy" aria-label="Guardar nombre">Guardar</button>
          <button type="button" class="btn" aria-label="Cancelar renombrado" @click="stopRename">Cancelar</button>
        </form>
        <p v-if="error" role="alert" class="msg err">{{ error }}</p>
      </dialog>
    </template>
    <dialog v-if="deleting" ref="deleteDialog" class="sheet" aria-labelledby="delete-title" aria-describedby="delete-text" @close="deleting = null">
      <h2 id="delete-title">¿Borrar «{{ deleting.name }}»?</h2>
      <p id="delete-text" class="px-4 text-sm text-fg-2">La playlist se borra para siempre. Las canciones siguen en tu biblioteca.</p>
      <div class="form justify-end">
        <button type="button" class="btn" autofocus @click="deleteDialog?.close()">Cancelar</button>
        <button type="button" class="btn btn-accent" @click="destroy">
          <Trash2 :size="16" :stroke-width="1.75" aria-hidden="true" /> Borrar playlist
        </button>
      </div>
    </dialog>
    <form v-if="!selected" class="form" @submit.prevent="create">
      <input id="new-playlist" v-model="newName" class="input !w-auto flex-1" required placeholder="Nueva playlist" aria-label="Nombre de la nueva playlist">
      <button type="submit" class="btn btn-accent" :disabled="busy || loading" aria-label="Crear playlist">
        <Plus :size="16" :stroke-width="2" aria-hidden="true" /> Crear
      </button>
    </form>

    <p v-if="error && editName === null" role="alert" class="msg err">{{ error }}</p>
    <p v-if="loadError" role="alert" class="msg err">
      {{ loadError }} <button type="button" class="btn" @click="load">Reintentar</button>
    </p>
    <Skeleton v-else-if="loading" />

    <template v-else-if="selected">
      <p v-if="!entries.length" class="msg">No hay canciones.</p>
      <ul v-else class="list">
        <li v-for="(s, i) in songs" :key="s.entryId">
          <SongRow
            :song="s"
            :number="i + 1"
            :active="currentSong?.entryId === s.entryId"
            @play="player.playPlaylist(selected.id, songs.filter(x => x.audioFileId), $event)"
          >
            <button :id="`up-${s.entryId}`" type="button" class="icon-btn !size-8" :disabled="i === 0" :aria-label="`Subir ${s.title} (posición ${i + 1})`" @click="move(i, -1)"><ArrowUp :size="16" :stroke-width="2" aria-hidden="true" /></button>
            <button :id="`down-${s.entryId}`" type="button" class="icon-btn !size-8" :disabled="i === songs.length - 1" :aria-label="`Bajar ${s.title} (posición ${i + 1})`" @click="move(i, 1)"><ArrowDown :size="16" :stroke-width="2" aria-hidden="true" /></button>
            <button :id="`remove-${s.entryId}`" type="button" class="icon-btn !size-8" :aria-label="`Quitar ${s.title} de la playlist (posición ${i + 1})`" @click="remove(i)"><X :size="16" :stroke-width="2" aria-hidden="true" /></button>
          </SongRow>
        </li>
      </ul>
    </template>

    <template v-else>
      <p v-if="!playlists.length" class="msg">No hay playlists.</p>
      <ul v-else class="list">
        <li v-for="p in playlists" :key="p.id">
          <button type="button" class="row" @click="openId = p.id">
            <span class="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent" aria-hidden="true"><ListMusic :size="20" :stroke-width="1.75" /></span>
            <span class="t"><strong>{{ p.name }}</strong><small>{{ p.songCount }} {{ p.songCount === 1 ? 'canción' : 'canciones' }}</small></span>
            <ChevronRight :size="18" :stroke-width="1.75" class="shrink-0 text-fg-3" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </template>
  </div>
</template>
