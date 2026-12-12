<script setup lang="ts">
import { moveEntry, toPlayerSong, type PlaylistEntry } from '../utils/playlist'

interface Playlist { id: string, name: string, songCount: number }

const player = usePlayer()
const auth = useAuth()
const { currentSong } = player

const playlists = ref<Playlist[]>([])
const selected = ref<Playlist | null>(null)
const entries = ref<PlaylistEntry[]>([])
const loading = ref(true)
const busy = ref(false)
const loadError = ref('')
const error = ref('')
const newName = ref('')
const editName = ref<string | null>(null)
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
      const list = await $fetch<Playlist[]>('/api/playlists')
      if (id !== req) return
      playlists.value = list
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
  player.syncPlaylist(selected.value!.id, songs.value.filter(s => s.audioFileId))
}

function show(playlist: Playlist | null) {
  selected.value = playlist
  entries.value = []
  editName.value = null
  load()
}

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

function startRename() {
  editName.value = selected.value!.name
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
    stopRename()
  })
}

function destroy() {
  const playlist = selected.value!
  if (!confirm(`¿Borrar la playlist «${playlist.name}»?`)) return
  run('No se pudo borrar la playlist.', async () => {
    await $fetch(`/api/playlists/${playlist.id}`, { method: 'DELETE' })
    player.syncPlaylist(playlist.id, [])
    show(null)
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
      <div class="detail">
        <button id="playlist-back" type="button" class="back" @click="show(null)">← Volver</button>
        <div class="t"><h2>{{ selected.name }}</h2></div>
      </div>
      <form v-if="editName !== null" class="form" @submit.prevent="rename" @keydown.esc="stopRename">
        <input id="rename-input" v-model="editName" required aria-label="Nuevo nombre de la playlist">
        <button type="submit" :disabled="busy" aria-label="Guardar nombre">Guardar</button>
        <button type="button" aria-label="Cancelar renombrado" @click="stopRename">Cancelar</button>
      </form>
      <div v-else class="form">
        <button id="rename-button" type="button" aria-label="Renombrar playlist" @click="startRename">Renombrar</button>
        <button type="button" aria-label="Borrar playlist" :disabled="busy" @click="destroy">Borrar</button>
      </div>
    </template>
    <form v-else class="form" @submit.prevent="create">
      <input v-model="newName" required placeholder="Nueva playlist" aria-label="Nombre de la nueva playlist">
      <button type="submit" :disabled="busy || loading" aria-label="Crear playlist">Crear</button>
    </form>

    <p v-if="error" role="alert" class="msg err">{{ error }}</p>
    <p v-if="loadError" role="alert" class="msg err">
      {{ loadError }} <button type="button" @click="load">Reintentar</button>
    </p>
    <p v-else-if="loading" class="msg">Cargando…</p>

    <template v-else-if="selected">
      <p v-if="!entries.length" class="msg">No hay canciones.</p>
      <ul v-else class="list">
        <li v-for="(s, i) in songs" :key="s.entryId">
          <SongRow
            :song="s"
            :active="currentSong?.entryId === s.entryId"
            @play="player.playPlaylist(selected.id, songs.filter(x => x.audioFileId), $event)"
          >
            <button :id="`up-${s.entryId}`" type="button" class="ctl" :disabled="i === 0" :aria-label="`Subir ${s.title} (posición ${i + 1})`" @click="move(i, -1)">↑</button>
            <button :id="`down-${s.entryId}`" type="button" class="ctl" :disabled="i === songs.length - 1" :aria-label="`Bajar ${s.title} (posición ${i + 1})`" @click="move(i, 1)">↓</button>
            <button :id="`remove-${s.entryId}`" type="button" class="ctl" :aria-label="`Quitar ${s.title} de la playlist (posición ${i + 1})`" @click="remove(i)">✕</button>
          </SongRow>
        </li>
      </ul>
    </template>

    <template v-else>
      <p v-if="!playlists.length" class="msg">No hay playlists.</p>
      <ul v-else class="list">
        <li v-for="p in playlists" :key="p.id">
          <button type="button" class="row" @click="show(p)">
            <span class="t"><strong>{{ p.name }}</strong></span>
            <small>{{ p.songCount }} {{ p.songCount === 1 ? 'canción' : 'canciones' }}</small>
          </button>
        </li>
      </ul>
    </template>
  </div>
</template>
