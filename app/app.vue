<script setup lang="ts">
import type { PlayerSong } from './composables/usePlayer'
import { formatDuration } from './utils/format'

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

async function load(reset: boolean) {
  const id = ++req
  loading.value = true
  error.value = ''
  try {
    const offset = reset ? 0 : songs.value.length
    const page = await $fetch<PlayerSong[]>('/api/songs', {
      query: { q: q.value.trim() || undefined, limit: PAGE, offset },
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
    hasMore.value = false
    error.value = ''
    loading.value = false
  }
})
onMounted(auth.check)
</script>

<template>
  <form v-if="authed === false" class="login" @submit.prevent="submit">
    <h1>Music Player</h1>init
    <label for="pw">Contraseña</label>
    <input id="pw" v-model="password" type="password" autocomplete="current-password" required autofocus>
    <p v-if="loginError" role="alert" class="err">{{ loginError }}</p>
    <button type="submit" :disabled="busy">Entrar</button>
  </form>

  <template v-else-if="authed">
  <header class="top">
    <h1>Music Player</h1>
    <input v-model="q" type="search" placeholder="Buscar canciones…" aria-label="Buscar canciones">
    <button type="button" class="out" @click="logout">Salir</button>
  </header>

  <main>
    <p v-if="error" role="alert" class="msg err">
      {{ error }} <button type="button" @click="load(true)">Reintentar</button>
    </p>
    <p v-else-if="loading && !songs.length" class="msg">Cargando…</p>
    <p v-else-if="!songs.length" class="msg">No hay canciones.</p>

    <ul v-if="songs.length" class="list">
      <li v-for="s in songs" :key="s.audioFileId">
        <button
          type="button"
          class="row"
          :class="{ active: currentSong?.audioFileId === s.audioFileId }"
          :aria-label="`Reproducir ${s.title} de ${s.artistName}`"
          @click="player.play(s)"
        >
          <span class="t">
            <strong>{{ s.title }}</strong>
            <small>{{ s.artistName }}<template v-if="s.albumTitle"> · {{ s.albumTitle }}</template></small>
          </span>
          <span class="fmt">{{ s.format }}</span>
          <span class="dur">{{ formatDuration(s.durationMs) }}</span>
        </button>
      </li>
    </ul>

    <div v-if="songs.length && hasMore" class="more">
      <button type="button" :disabled="loading" @click="load(false)">
        {{ loading ? 'Cargando…' : 'Cargar más' }}
      </button>
    </div>
  </main>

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
.list { list-style: none; margin: 0; padding: 0; }
.row { display: flex; align-items: center; gap: .75rem; width: 100%; padding: .6rem 1rem; background: none; border: 0; color: inherit; text-align: left; cursor: pointer; }
.row:hover, .row.active { background: #222; }
.row.active strong { color: #1db954; }
.t { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.t strong, .t small, .now strong, .now small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
small { color: #aaa; }
.fmt { font-size: .75rem; padding: .1rem .4rem; border: 1px solid #444; border-radius: 4px; text-transform: uppercase; color: #aaa; }
.dur { font-variant-numeric: tabular-nums; color: #aaa; font-size: .85rem; }
.more { text-align: center; padding: 1rem; }
.more button, .msg button { padding: .5rem 1rem; border-radius: 6px; border: 1px solid #444; background: #222; color: inherit; cursor: pointer; }
.bar { position: fixed; left: 0; right: 0; bottom: 0; display: flex; align-items: center; gap: .6rem; flex-wrap: wrap; padding: .6rem 1rem; background: #181818; border-top: 1px solid #333; }
.now { display: flex; flex-direction: column; flex: 1 1 10rem; min-width: 0; }
.pp { width: 2.5rem; height: 2.5rem; border-radius: 50%; border: 0; background: #1db954; color: #000; cursor: pointer; }
.ctl { width: 2.25rem; height: 2.25rem; border-radius: 50%; border: 1px solid #444; background: #222; color: inherit; cursor: pointer; padding: 0; }
.ctl:disabled { opacity: .4; cursor: default; }
.ctl.on { border-color: #1db954; color: #1db954; }
.pp:disabled { background: #333; cursor: default; }
.seek { flex: 2 1 10rem; }
.vol { width: 6rem; }
@media (max-width: 600px) { .seek { flex-basis: 100%; order: 5; } .vol { order: 6; flex: 1; width: auto; } }
</style>
