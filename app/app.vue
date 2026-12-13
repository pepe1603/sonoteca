<script setup lang="ts">
import type { PlayerSong } from './composables/usePlayer'
import { formatDuration } from './utils/format'
import { filterAlbums, filterArtists } from './utils/library'
import type { AlbumItem } from './components/AlbumGrid.vue'
import type { ArtistItem } from './components/ArtistList.vue'

interface GenreItem { id: string, name: string, songCount: number }

const PAGE = 100
const player = usePlayer()
const auth = useAuth()
const { authed } = auth
const { currentSong, isPlaying, positionMs, durationMs, volume, shuffle, repeatMode } = player
const repeatLabel = { off: 'Repetir: desactivado', all: 'Repetir: toda la lista', one: 'Repetir: una canción' }

const q = ref('')
const songs = ref<PlayerSong[]>([])
const loading = ref(false)
const error = ref('')
const hasMore = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
let req = 0
let loadedQ = ''

const TABS = [
  { id: 'songs', label: 'Canciones', hint: 'Buscar canciones…' },
  { id: 'albums', label: 'Álbumes', hint: 'Buscar álbumes o artistas…' },
  { id: 'artists', label: 'Artistas', hint: 'Buscar artistas…' },
  { id: 'genres', label: 'Géneros', hint: '' },
  { id: 'recent', label: 'Recientes', hint: '' },
  { id: 'playlists', label: 'Playlists', hint: '' },
  { id: 'library', label: 'Biblioteca', hint: '' },
] as const
type Tab = typeof TABS[number]['id']
const tab = ref<Tab>('songs')
const album = ref<AlbumItem | null>(null)
const artist = ref<ArtistItem | null>(null)
const genre = ref<GenreItem | null>(null)
const adding = ref<PlayerSong | null>(null)
const queueOpen = ref(false)
const uploading = ref(false)
const coverError = ref('')

function useRemote<T>(url: string) {
  const items = ref<T[]>([])
  const loading = ref(false)
  const error = ref('')
  const loaded = ref(false)
  async function load() {
    loading.value = true
    error.value = ''
    try {
      items.value = await $fetch<T[]>(url)
      loaded.value = true
    } catch (e) {
      auth.expire(e)
      error.value = 'No se pudo cargar la lista.'
    } finally {
      loading.value = false
    }
  }
  function clear() {
    items.value = []
    loaded.value = false
    error.value = ''
    loading.value = false
  }
  return { items, loading, error, loaded, load, clear }
}
const albums = useRemote<AlbumItem>('/api/albums')

async function changeCover(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  const current = album.value
  input.value = ''
  if (!file || !current) return
  uploading.value = true
  coverError.value = ''
  try {
    await $fetch(`/api/albums/${encodeURIComponent(current.id)}/artwork`, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } })
    await albums.load()
    album.value = albums.items.value.find((a) => a.id === current.id) ?? current
  } catch (err) {
    auth.expire(err)
    coverError.value = 'No se pudo cambiar la portada.'
  } finally {
    uploading.value = false
  }
}
const artists = useRemote<ArtistItem>('/api/artists')
const genres = useRemote<GenreItem>('/api/genres')
const shownAlbums = computed(() => filterAlbums(albums.items.value, q.value))
const shownArtists = computed(() => filterArtists(artists.items.value, q.value))
const hint = computed(() => TABS.find(t => t.id === tab.value)!.hint)

watch(tab, (t) => {
  q.value = ''
  album.value = null
  artist.value = null
  genre.value = null
  if (t === 'songs') {
    if (loadedQ !== '') load(true)
    else player.setQueue(songs.value)
  } else if (t === 'albums' || t === 'artists' || t === 'genres') {
    const r = t === 'albums' ? albums : t === 'artists' ? artists : genres
    if (!r.loaded.value) r.load()
  }
})

function onTabKey(e: KeyboardEvent) {
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!d) return
  e.preventDefault()
  const i = (TABS.findIndex(t => t.id === tab.value) + d + TABS.length) % TABS.length
  tab.value = TABS[i]!.id
  nextTick(() => document.getElementById(`tab-${tab.value}`)?.focus())
}

function onScanned() {
  albums.clear()
  artists.clear()
  genres.clear()
  load(true)
}

async function load(reset: boolean) {
  const id = ++req
  loading.value = true
  error.value = ''
  loadedQ = q.value.trim()
  try {
    const offset = reset ? 0 : songs.value.length
    const page = await $fetch<PlayerSong[]>('/api/songs', {
      query: { q: loadedQ || undefined, limit: PAGE, offset },
    })
    if (id !== req) return
    songs.value = reset ? page : [...songs.value, ...page]
    hasMore.value = page.length === PAGE
  } catch (e) {
    auth.expire(e)
    if (id !== req) return
    error.value = 'No se pudo cargar la biblioteca.'
  } finally {
    if (id === req) loading.value = false
  }
}

watch(songs, l => player.setQueue(l))

watch(q, () => {
  clearTimeout(timer)
  if (tab.value !== 'songs') return
  timer = setTimeout(() => load(true), 250)
})

const password = ref('')
const loginError = ref('')
const busy = ref(false)

async function submit() {
  busy.value = true
  loginError.value = await auth.login(password.value)
  busy.value = false
  password.value = ''
}

async function logout() {
  player.reset()
  await auth.logout()
}

watch(authed, (ok) => {
  if (ok) {
    player.init()
    load(true)
  } else {
    req++
    player.reset()
    songs.value = []
    q.value = ''
    tab.value = 'songs'
    adding.value = null
    queueOpen.value = false
    albums.clear()
    artists.clear()
    genres.clear()
    hasMore.value = false
    error.value = ''
    loading.value = false
  }
})
onMounted(auth.check)
</script>

<template>
  <form v-if="authed === false" class="login" @submit.prevent="submit">
    <h1>Music Player</h1>
    <label for="pw">Contraseña</label>
    <input id="pw" v-model="password" type="password" autocomplete="current-password" required autofocus>
    <p v-if="loginError" role="alert" class="err">{{ loginError }}</p>
    <button type="submit" :disabled="busy">Entrar</button>
  </form>

  <template v-else-if="authed">
  <header class="top">
    <h1>Music Player</h1>
    <input v-if="!album && !artist && hint" v-model="q" type="search" :placeholder="hint" :aria-label="hint">
    <button type="button" class="out" @click="logout">Salir</button>
  </header>

  <main>
    <div class="tabs" role="tablist" aria-label="Biblioteca" @keydown="onTabKey">
      <button
        v-for="t in TABS"
        :id="`tab-${t.id}`"
        :key="t.id"
        type="button"
        role="tab"
        :aria-selected="tab === t.id"
        aria-controls="panel"
        :tabindex="tab === t.id ? 0 : -1"
        @click="tab = t.id"
      >{{ t.label }}</button>
    </div>

    <div id="panel" role="tabpanel" :aria-labelledby="`tab-${tab}`">
      <template v-if="tab === 'songs'">
        <p v-if="error" role="alert" class="msg err">
          {{ error }} <button type="button" @click="load(true)">Reintentar</button>
        </p>
        <p v-else-if="loading && !songs.length" class="msg">Cargando…</p>
        <p v-else-if="!songs.length" class="msg">No hay canciones.</p>

        <ul v-if="songs.length" class="list">
          <li v-for="s in songs" :key="s.audioFileId">
            <SongRow :song="s" :active="currentSong?.audioFileId === s.audioFileId" @play="player.play" @add="adding = $event" />
          </li>
        </ul>

        <div v-if="songs.length && hasMore" class="more">
          <button type="button" :disabled="loading" @click="load(false)">
            {{ loading ? 'Cargando…' : 'Cargar más' }}
          </button>
        </div>
      </template>

      <template v-else-if="tab === 'albums'">
        <SongDetail v-if="album" :key="album.id" :query="{ albumId: album.id }" @back="album = null" @add="adding = $event">
          <Cover :id="album.id" :title="album.title" :has-artwork="album.hasArtwork" :version="album.updatedAt" />
          <div class="t">
            <h2>{{ album.title }}</h2><small>{{ album.artistName }}</small>
            <label class="cover-upload">Cambiar portada
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" :disabled="uploading" @change="changeCover">
            </label>
            <p v-if="coverError" role="alert" class="msg err">{{ coverError }}</p>
          </div>
        </SongDetail>
        <template v-else>
          <p v-if="albums.error.value" role="alert" class="msg err">
            {{ albums.error.value }} <button type="button" @click="albums.load()">Reintentar</button>
          </p>
          <p v-else-if="albums.loading.value" class="msg">Cargando…</p>
          <p v-else-if="!shownAlbums.length" class="msg">No hay álbumes.</p>
          <AlbumGrid v-else :albums="shownAlbums" @open="album = $event" />
        </template>
      </template>

      <template v-else-if="tab === 'artists'">
        <SongDetail v-if="artist" :key="artist.id" :query="{ artistId: artist.id }" @back="artist = null" @add="adding = $event">
          <div class="t"><h2>{{ artist.name }}</h2><small>{{ artist.albumCount }} {{ artist.albumCount === 1 ? 'álbum' : 'álbumes' }} · {{ artist.songCount }} {{ artist.songCount === 1 ? 'canción' : 'canciones' }}</small></div>
        </SongDetail>
        <template v-else>
          <p v-if="artists.error.value" role="alert" class="msg err">
            {{ artists.error.value }} <button type="button" @click="artists.load()">Reintentar</button>
          </p>
          <p v-else-if="artists.loading.value" class="msg">Cargando…</p>
          <p v-else-if="!shownArtists.length" class="msg">No hay artistas.</p>
          <ArtistList v-else :artists="shownArtists" @open="artist = $event" />
        </template>
      </template>

      <template v-else-if="tab === 'genres'">
        <SongDetail v-if="genre" :key="genre.id" :query="{ genreId: genre.id }" @back="genre = null" @add="adding = $event">
          <div class="t"><h2>{{ genre.name }}</h2><small>{{ genre.songCount }} {{ genre.songCount === 1 ? 'canción' : 'canciones' }}</small></div>
        </SongDetail>
        <template v-else>
          <p v-if="genres.error.value" role="alert" class="msg err">
            {{ genres.error.value }} <button type="button" @click="genres.load()">Reintentar</button>
          </p>
          <p v-else-if="genres.loading.value" class="msg">Cargando…</p>
          <p v-else-if="!genres.items.value.length" class="msg">No hay géneros.</p>
          <ul v-else class="list">
            <li v-for="g in genres.items.value" :key="g.id">
              <button type="button" class="row" @click="genre = g">
                <span class="t"><strong>{{ g.name }}</strong></span>
                <small>{{ g.songCount }} {{ g.songCount === 1 ? 'canción' : 'canciones' }}</small>
              </button>
            </li>
          </ul>
        </template>
      </template>

      <RecentPanel v-else-if="tab === 'recent'" @add="adding = $event" />
      <LibraryPanel v-else-if="tab === 'library'" @scanned="onScanned" />
      <PlaylistPanel v-else />
    </div>
  </main>

  <AddToPlaylist v-if="adding" :song="adding" @close="adding = null" />
  <QueuePanel v-if="queueOpen" @close="queueOpen = false" />

  <footer class="bar">
    <div class="now">
      <strong>{{ currentSong?.title ?? 'Nada en reproducción' }}</strong>
      <small v-if="currentSong">{{ currentSong.artistName }}</small>
    </div>
    <button type="button" class="ctl" :disabled="!currentSong" aria-label="Anterior" @click="player.prev()">⏮</button>
    <button
      type="button"
      class="pp"
      :disabled="!currentSong"
      :aria-label="isPlaying ? 'Pausar' : 'Reproducir'"
      @click="player.toggle()"
    >{{ isPlaying ? '⏸' : '▶' }}</button>
    <button type="button" class="ctl" :disabled="!currentSong" aria-label="Siguiente" @click="player.next()">⏭</button>
    <button type="button" class="ctl" :class="{ on: shuffle }" :aria-pressed="shuffle" aria-label="Aleatorio" @click="player.toggleShuffle()">🔀</button>
    <button type="button" class="ctl" :class="{ on: repeatMode !== 'off' }" :aria-label="repeatLabel[repeatMode]" @click="player.cycleRepeat()">{{ repeatMode === 'one' ? '🔂' : '🔁' }}</button>
    <button type="button" class="back" aria-haspopup="dialog" @click="queueOpen = true">Cola</button>
    <span class="dur">{{ formatDuration(positionMs) }}</span>
    <input
      class="seek"
      type="range"
      min="0"
      :max="Math.max(durationMs, 1)"
      step="1000"
      :value="positionMs"
      :disabled="!currentSong"
      aria-label="Posición"
      @input="player.seek(Number(($event.target as HTMLInputElement).value))"
    >
    <span class="dur">{{ formatDuration(durationMs) }}</span>
    <input
      class="vol"
      type="range"
      min="0"
      max="100"
      :value="volume"
      aria-label="Volumen"
      @input="player.setVolume(Number(($event.target as HTMLInputElement).value))"
    >
  </footer>
  </template>
</template>

<style>
:root { color-scheme: dark; }
body { margin: 0; background: #121212; color: #eee; font-family: system-ui, sans-serif; }
button, input { font: inherit; }
button:focus-visible, input:focus-visible { outline: 2px solid #1db954; outline-offset: 2px; }
.top { position: sticky; top: 0; display: flex; gap: 1rem; align-items: center; flex-wrap: wrap; padding: .75rem 1rem; background: #181818; z-index: 1; }
.top h1 { margin: 0; font-size: 1.2rem; }
.out { background: none; border: 0; color: #aaa; cursor: pointer; text-decoration: underline; }
.login { display: flex; flex-direction: column; gap: .6rem; max-width: 20rem; margin: 20vh auto 0; padding: 0 1rem; }
.login h1 { margin: 0 0 .5rem; font-size: 1.2rem; }
.login input { padding: .5rem .75rem; border-radius: 6px; border: 1px solid #333; background: #222; color: inherit; }
.login button { padding: .5rem 1rem; border-radius: 6px; border: 0; background: #1db954; color: #000; cursor: pointer; }
.login .err { margin: 0; }
.top input { flex: 1; min-width: 12rem; padding: .5rem .75rem; border-radius: 6px; border: 1px solid #333; background: #222; color: inherit; }
main { padding: 0 0 7rem; max-width: 900px; margin: 0 auto; }
.msg { padding: 2rem 1rem; text-align: center; color: #aaa; }
.err { color: #ff8a8a; }
.cover-upload { display: block; margin-top: .4rem; font-size: .85rem; color: #aaa; }
.cover-upload input { display: block; margin-top: .2rem; max-width: 100%; }
.list { list-style: none; margin: 0; padding: 0; }
.row { display: flex; align-items: center; gap: .75rem; width: 100%; min-width: 0; padding: .6rem 1rem; background: none; border: 0; color: inherit; text-align: left; cursor: pointer; }
.row:hover, .row.active { background: #222; }
.row:disabled { opacity: .4; cursor: default; background: none; }
.songrow { display: flex; align-items: center; gap: .35rem; }
.songrow > .ctl { flex: none; }
.songrow > .ctl:last-child { margin-right: 1rem; }
.row.active strong { color: #1db954; }
.t { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.t strong, .t small, .now strong, .now small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
small { color: #aaa; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.fmt { font-size: .75rem; padding: .1rem .4rem; border: 1px solid #444; border-radius: 4px; text-transform: uppercase; color: #aaa; }
.dur { font-variant-numeric: tabular-nums; color: #aaa; font-size: .85rem; }
.tabs { display: flex; flex-wrap: wrap; gap: .25rem; padding: .5rem 1rem; }
.tabs button { padding: .4rem .9rem; border-radius: 999px; border: 1px solid #444; background: #222; color: inherit; cursor: pointer; }
.tabs button[aria-selected="true"] { background: #1db954; border-color: #1db954; color: #000; }
.grid { list-style: none; margin: 0; padding: 0 1rem; display: grid; grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); gap: 1rem; }
.card { display: flex; flex-direction: column; gap: .2rem; width: 100%; padding: .5rem; background: none; border: 0; border-radius: 8px; color: inherit; text-align: left; cursor: pointer; }
.card:hover { background: #222; }
.card strong, .card small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cover { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 6px; background: #222; }
.ph { display: flex; align-items: center; justify-content: center; font-size: 2.5rem; font-weight: 700; color: #fff; }
.detail { display: flex; align-items: center; gap: 1rem; padding: .5rem 1rem; }
.detail .cover { width: 5rem; flex: none; font-size: 2rem; }
.detail h2 { margin: 0; font-size: 1.2rem; }
.back { padding: .4rem .8rem; border-radius: 6px; border: 1px solid #444; background: #222; color: inherit; cursor: pointer; }
.more { text-align: center; padding: 1rem; }
.form { display: flex; gap: .5rem; flex-wrap: wrap; padding: .5rem 1rem; }
.form input { flex: 1; min-width: 8rem; padding: .4rem .75rem; border-radius: 6px; border: 1px solid #333; background: #222; color: inherit; }
dialog { width: min(24rem, calc(100vw - 2rem)); max-height: 80vh; padding: 0; border: 1px solid #444; border-radius: 8px; background: #181818; color: inherit; }
dialog::backdrop { background: rgb(0 0 0 / .6); }
dialog h2 { margin: 0; padding: 1rem 1rem .5rem; font-size: 1.1rem; overflow-wrap: anywhere; }
dialog .msg { padding: .5rem 1rem; }
dialog h3 { margin: 0; font-size: 1rem; }
.more button, .msg button, .form button { padding: .5rem 1rem; border-radius: 6px; border: 1px solid #444; background: #222; color: inherit; cursor: pointer; }
.bar { position: fixed; left: 0; right: 0; bottom: 0; display: flex; align-items: center; gap: .6rem; flex-wrap: wrap; padding: .6rem 1rem; background: #181818; border-top: 1px solid #333; }
.now { display: flex; flex-direction: column; flex: 1 1 10rem; min-width: 0; }
.pp { width: 2.5rem; height: 2.5rem; border-radius: 50%; border: 0; background: #1db954; color: #000; cursor: pointer; }
.ctl { width: 2.25rem; height: 2.25rem; border-radius: 50%; border: 1px solid #444; background: #222; color: inherit; cursor: pointer; padding: 0; }
.ctl:disabled { opacity: .4; cursor: default; }
.ctl.on { border-color: #1db954; color: #1db954; }
.pp:disabled { background: #333; cursor: default; }
.seek { flex: 2 1 10rem; }
.vol { width: 6rem; }
@media (max-width: 600px) { .songrow .fmt { display: none; } .songrow .row { gap: .5rem; } .seek { flex-basis: 100%; order: 5; } .vol { order: 6; flex: 1; width: auto; } }
</style>
