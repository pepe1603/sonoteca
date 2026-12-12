import { listenTick, newListen } from '../utils/history'
import { currentKey, keyOf, pickNext, pickPrev, type RepeatMode } from '../utils/queue'

export interface PlayerSong {
  id: string
  title: string
  artistName: string
  albumTitle: string | null
  durationMs: number
  format: string
  audioFileId: string
  entryId?: string
}

const currentSong = ref<PlayerSong | null>(null)
const isPlaying = ref(false)
const positionMs = ref(0)
const durationMs = ref(0)
const volume = ref(70)
const shuffle = ref(false)
const repeatMode = ref<RepeatMode>('off')

let queue: PlayerSong[] = []
let browsed: PlayerSong[] = []
let queuePlaylistId: string | null = null
let history: string[] = []

let audio: HTMLAudioElement | null = null
let lastSave = 0
let initialized = false
let listen = newListen()

function save() {
  const song = currentSong.value
  if (!song) return
  lastSave = Date.now()
  $fetch('/api/playback', {
    method: 'POST',
    body: {
      songId: song.id,
      audioFileId: song.audioFileId,
      positionMs: Math.round(positionMs.value),
      volume: Math.round(volume.value),
      isPlaying: isPlaying.value,
      shuffle: shuffle.value,
      repeatMode: repeatMode.value,
    },
  }).catch(useAuth().expire)
}

let saveTimer: ReturnType<typeof setTimeout> | undefined
function saveSoon() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(save, 500)
}

function recordPlay() {
  const song = currentSong.value
  if (!song) return
  $fetch('/api/history', {
    method: 'POST',
    body: { songId: song.id, audioFileId: song.audioFileId },
  }).catch(useAuth().expire)
}

function load(song: PlayerSong, startMs: number) {
  if (!audio) return
  listen = newListen()
  currentSong.value = song
  audio.src = `/api/audio/${song.audioFileId}/stream`
  durationMs.value = song.durationMs
  positionMs.value = startMs
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: song.title, artist: song.artistName, album: song.albumTitle ?? '' })
  }
  if (startMs > 0) {
    audio.addEventListener('loadedmetadata', () => {
      if (audio) audio.currentTime = startMs / 1000
    }, { once: true })
  }
}

async function init() {
  if (initialized || !import.meta.client) return
  initialized = true
  audio = new Audio()
  audio.preload = 'metadata'
  audio.volume = volume.value / 100
  audio.addEventListener('timeupdate', () => {
    if (!audio) return
    positionMs.value = audio.currentTime * 1000
    if (!audio.seeking) {
      const tick = listenTick(listen, positionMs.value, durationMs.value)
      listen = tick.listen
      if (tick.record) recordPlay()
    }
    updatePositionState()
    if (isPlaying.value && Date.now() - lastSave > 3000) save()
  })
  audio.addEventListener('seeking', () => { listen = { ...listen, lastMs: null } })
  audio.addEventListener('durationchange', () => {
    if (audio && Number.isFinite(audio.duration)) durationMs.value = audio.duration * 1000
  })
  audio.addEventListener('play', () => { isPlaying.value = true })
  audio.addEventListener('pause', () => { isPlaying.value = false; save() })
  audio.addEventListener('ended', () => {
    listen = newListen()
    if (!advance(true)) { isPlaying.value = false; save() }
  })
  setupMediaSession()
  audio.addEventListener('error', () => { if (currentSong.value) useAuth().check() })

  try {
    const state = await $fetch<any>('/api/playback')
    if (!state) return
    if (typeof state.shuffle === 'boolean') shuffle.value = state.shuffle
    if (['off', 'all', 'one'].includes(state.repeatMode)) repeatMode.value = state.repeatMode
    if (typeof state.volume === 'number') {
      volume.value = state.volume
      audio.volume = state.volume / 100
    }
    if (!state.audioFileId) return
    const [song] = await $fetch<PlayerSong[]>('/api/songs', { query: { audioFileId: state.audioFileId, limit: 1 } })
    if (song) load(song, state.positionMs ?? 0)
  } catch (e) {
    useAuth().expire(e)
  }
}

function reset() {
  clearTimeout(saveTimer)
  currentSong.value = null
  isPlaying.value = false
  positionMs.value = 0
  durationMs.value = 0
  shuffle.value = false
  repeatMode.value = 'off'
  queue = []
  browsed = []
  queuePlaylistId = null
  history = []
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = null
    navigator.mediaSession.playbackState = 'none'
    for (const a of mediaActions) navigator.mediaSession.setActionHandler(a, null)
  }
  if (audio) {
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
    audio = null
  }
  initialized = false
}

const mediaActions: MediaSessionAction[] = ['play', 'pause', 'previoustrack', 'nexttrack', 'seekto']

function updatePositionState() {
  if (!('mediaSession' in navigator) || !audio || !Number.isFinite(audio.duration)) return
  try {
    navigator.mediaSession.setPositionState({ duration: audio.duration, position: Math.min(audio.currentTime, audio.duration), playbackRate: audio.playbackRate })
  } catch {}
}

function setupMediaSession() {
  if (!('mediaSession' in navigator)) return
  const ms = navigator.mediaSession
  ms.setActionHandler('play', () => { audio?.play().catch(() => {}) })
  ms.setActionHandler('pause', () => { audio?.pause() })
  ms.setActionHandler('previoustrack', prev)
  ms.setActionHandler('nexttrack', () => { advance(false) })
  ms.setActionHandler('seekto', (d) => { if (d.seekTime != null) seek(d.seekTime * 1000) })
}

function go(song: PlayerSong, remember = true) {
  if (!audio) return
  if (remember && currentSong.value) history = [...history, keyOf(currentSong.value)].slice(-500)
  load(song, 0)
  audio.play().catch(() => {})
}

function advance(auto: boolean) {
  const id = pickNext({
    list: queue,
    currentId: currentKey(queue, currentSong.value),
    shuffle: shuffle.value,
    repeatMode: repeatMode.value,
    history,
    auto,
    rand: Math.random,
  })
  const song = id && queue.find(s => keyOf(s) === id)
  if (!song) return false
  go(song)
  return true
}

function prev() {
  if (!audio) return
  const r = pickPrev({
    list: queue,
    currentId: currentKey(queue, currentSong.value),
    shuffle: shuffle.value,
    history,
    positionMs: positionMs.value,
  })
  const song = 'id' in r ? queue.find(s => keyOf(s) === r.id) : undefined
  if (!song) {
    audio.currentTime = 0
    positionMs.value = 0
    saveSoon()
    return
  }
  if (shuffle.value) history = history.slice(0, -1)
  go(song, false)
}

function seek(ms: number) {
  if (!audio) return
  audio.currentTime = ms / 1000
  positionMs.value = ms
  saveSoon()
}

export function usePlayer() {
  function setQueue(list: PlayerSong[]) {
    browsed = list
    if (!queuePlaylistId) queue = list
  }

  function play(song: PlayerSong) {
    queuePlaylistId = null
    queue = browsed
    go(song)
  }

  function playPlaylist(playlistId: string, list: PlayerSong[], song: PlayerSong) {
    queuePlaylistId = playlistId
    queue = list
    go(song)
  }

  function syncPlaylist(playlistId: string, list: PlayerSong[]) {
    if (queuePlaylistId !== playlistId) return
    if (!list.length) queuePlaylistId = null
    queue = list.length ? list : browsed
  }

  function toggle() {
    if (!audio || !currentSong.value) return
    if (audio.paused) audio.play().catch(() => {})
    else audio.pause()
  }

  function toggleShuffle() {
    shuffle.value = !shuffle.value
    history = []
    saveSoon()
  }

  function cycleRepeat() {
    repeatMode.value = repeatMode.value === 'off' ? 'all' : repeatMode.value === 'all' ? 'one' : 'off'
    saveSoon()
  }

  function setVolume(v: number) {
    volume.value = Math.min(100, Math.max(0, v))
    if (audio) audio.volume = volume.value / 100
    saveSoon()
  }

  return { currentSong, isPlaying, positionMs, durationMs, volume, shuffle, repeatMode, init, reset, setQueue, play, playPlaylist, syncPlaylist, next: () => advance(false), prev, toggleShuffle, cycleRepeat, toggle, seek, setVolume }
}
