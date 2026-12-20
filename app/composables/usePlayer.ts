import { listenTick, newListen } from '../utils/history'
import { currentKey, insertNext, keyOf, pickNext, pickPrev, pickStart, remember, removeKey, reshuffle, upcoming, type RepeatMode } from '../utils/queue'

export interface PlayerSong {
  id: string
  title: string
  artistName: string
  albumTitle: string | null
  durationMs: number
  format: string
  audioFileId: string
  entryId?: string
  albumId?: string | null
  trackNumber?: number | null
  discNumber?: number | null
}

const currentSong = ref<PlayerSong | null>(null)
const isPlaying = ref(false)
const playError = ref(false)
const positionMs = ref(0)
const durationMs = ref(0)
const volume = ref(70)
const shuffle = ref(false)
const repeatMode = ref<RepeatMode>('off')

const queue = shallowRef<PlayerSong[]>([])
const history = shallowRef<string[]>([])
const ranks = new Map<string, number>()
let browsed: PlayerSong[] = []
let queuePlaylistId: string | null = null
let edited = false
let inserted = 0

function rank(key: string) {
  let r = ranks.get(key)
  if (r === undefined) ranks.set(key, r = Math.random())
  return r
}

const upNext = computed(() => {
  const current = currentSong.value
  if (!current) return { songs: [] as PlayerSong[], stops: false }
  const order = { list: queue.value, current, shuffle: shuffle.value, repeatMode: repeatMode.value, history: history.value, rank }
  const auto = repeatMode.value !== 'one'
  let ids = upcoming({ ...order, auto })
  const stops = auto && !ids.length
  if (stops) ids = upcoming({ ...order, auto: false })
  const byKey = new Map(queue.value.map(s => [keyOf(s), s]))
  return { songs: ids.map(id => byKey.get(id)!), stops: stops && ids.length > 0 }
})

let audio: HTMLAudioElement | null = null
let lastSave = 0
let initialized = false
let listen = newListen()
let playId: string | null = null
let loads = 0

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
  const mine = loads
  $fetch<{ id: string }>('/api/history', {
    method: 'POST',
    body: { songId: song.id, audioFileId: song.audioFileId },
  }).then((r) => {
    // shortcut: if the song changed before this answered, its row keeps duration 0; fine for stats
    if (loads === mine) playId = r.id
  }).catch(useAuth().expire)
}

function finishPlay(completed: boolean, keepalive = false) {
  if (!playId) return
  const id = playId
  playId = null
  $fetch(`/api/history/${id}`, { method: 'PATCH', body: { durationPlayedMs: Math.round(listen.listenedMs), completed }, keepalive }).catch(() => {})
}

function load(song: PlayerSong, startMs: number) {
  if (!audio) return
  finishPlay(false)
  loads++
  listen = newListen()
  playError.value = false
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

function resume() {
  if (playError.value && currentSong.value) load(currentSong.value, positionMs.value)
  audio?.play().catch(() => {})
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
  addEventListener('pagehide', () => finishPlay(false, true))
  audio.addEventListener('seeking', () => { listen = { ...listen, lastMs: null } })
  audio.addEventListener('durationchange', () => {
    if (audio && Number.isFinite(audio.duration)) durationMs.value = audio.duration * 1000
  })
  audio.addEventListener('play', () => { isPlaying.value = true })
  audio.addEventListener('pause', () => { isPlaying.value = false; save() })
  audio.addEventListener('ended', () => {
    finishPlay(true)
    listen = newListen()
    if (!advance(true)) { isPlaying.value = false; save() }
  })
  setupMediaSession()
  audio.addEventListener('error', () => {
    if (!currentSong.value) return
    playError.value = true
    audio?.pause()
    useAuth().check()
  })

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
  playError.value = false
  positionMs.value = 0
  durationMs.value = 0
  shuffle.value = false
  repeatMode.value = 'off'
  queue.value = []
  browsed = []
  queuePlaylistId = null
  edited = false
  history.value = []
  ranks.clear()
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
  ms.setActionHandler('play', resume)
  ms.setActionHandler('pause', () => { audio?.pause() })
  ms.setActionHandler('previoustrack', prev)
  ms.setActionHandler('nexttrack', () => { advance(false) })
  ms.setActionHandler('seekto', (d) => { if (d.seekTime != null) seek(d.seekTime * 1000) })
}

function go(song: PlayerSong, keep = true) {
  if (!audio) return
  if (keep && currentSong.value) history.value = remember(history.value, keyOf(currentSong.value))
  load(song, 0)
  audio.play().catch(() => {})
}

function advance(auto: boolean) {
  const id = pickNext({
    list: queue.value,
    currentId: currentKey(queue.value, currentSong.value),
    shuffle: shuffle.value,
    repeatMode: repeatMode.value,
    history: history.value,
    auto,
    rank,
  })
  const song = auto && repeatMode.value === 'one' ? currentSong.value : id && queue.value.find(s => keyOf(s) === id)
  if (!song) return false
  go(song)
  return true
}

function prev() {
  if (!audio) return
  const r = pickPrev({
    list: queue.value,
    currentId: currentKey(queue.value, currentSong.value),
    shuffle: shuffle.value,
    history: history.value,
    positionMs: positionMs.value,
  })
  const song = 'id' in r ? queue.value.find(s => keyOf(s) === r.id) : undefined
  if (!song) {
    audio.currentTime = 0
    positionMs.value = 0
    saveSoon()
    return
  }
  if (shuffle.value) history.value = history.value.slice(0, -1)
  go(song, false)
}

function seek(ms: number) {
  if (!audio) return
  audio.currentTime = ms / 1000
  positionMs.value = ms
  saveSoon()
}

function unload() {
  currentSong.value = null
  isPlaying.value = false
  playError.value = false
  positionMs.value = 0
  durationMs.value = 0
  audio?.pause()
  audio?.removeAttribute('src')
  audio?.load()
}

export function usePlayer() {
  function setQueue(list: PlayerSong[]) {
    browsed = list
    if (!queuePlaylistId && !edited) queue.value = list
  }

  function play(song: PlayerSong) {
    queuePlaylistId = null
    edited = false
    queue.value = browsed
    go(song)
  }

  function playPlaylist(playlistId: string, list: PlayerSong[], song: PlayerSong) {
    queuePlaylistId = playlistId
    edited = false
    queue.value = list
    go(song)
  }

  function playAll(list: PlayerSong[], random: boolean, playlistId?: string, pinned = false) {
    const song = pickStart(list, random)
    if (!song) return
    if (shuffle.value !== random) toggleShuffle()
    if (playlistId) playPlaylist(playlistId, list.filter(s => s.audioFileId), song)
    else if (pinned) {
      queuePlaylistId = null
      edited = true
      queue.value = list
      go(song)
    } else {
      setQueue(list)
      play(song)
    }
  }

  function updateSong(patch: Partial<PlayerSong> & { id: string }) {
    const apply = (s: PlayerSong) => (s.id === patch.id ? { ...s, ...patch } : s)
    if (currentSong.value) currentSong.value = apply(currentSong.value)
    queue.value = queue.value.map(apply)
    browsed = browsed.map(apply)
  }

  function syncPlaylist(playlistId: string, list: PlayerSong[]) {
    if (queuePlaylistId !== playlistId) return
    if (!list.length) queuePlaylistId = null
    queue.value = list.length ? list : browsed
  }

  function edit(list: PlayerSong[]) {
    edited = true
    queuePlaylistId = null
    queue.value = list
  }

  function playNext(song: PlayerSong) {
    if (!currentSong.value) return play(song)
    const entryId = `queued-${++inserted}`
    ranks.set(entryId, -inserted)
    edit(insertNext(queue.value, currentSong.value, song, entryId))
  }

  function removeFromQueue(song: PlayerSong) {
    history.value = history.value.filter(k => k !== keyOf(song))
    edit(removeKey(queue.value, keyOf(song)))
  }

  function toggle() {
    if (!audio || !currentSong.value) return
    if (audio.paused) resume()
    else audio.pause()
  }

  function toggleShuffle() {
    reshuffle(ranks, currentSong.value ? [...history.value, keyOf(currentSong.value)] : history.value)
    shuffle.value = !shuffle.value
    history.value = []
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

  function forget(audioFileIds: string[]) {
    const gone = (s: PlayerSong) => audioFileIds.includes(s.audioFileId)
    const keys = new Set(queue.value.filter(gone).map(keyOf).concat(audioFileIds))
    const current = currentSong.value
    if (current && gone(current)) {
      const next = isPlaying.value ? upNext.value.songs.find(s => !gone(s)) : undefined
      if (next) go(next, false)
      else unload()
    }
    browsed = browsed.filter(s => !gone(s))
    queue.value = queue.value.filter(s => !gone(s))
    history.value = history.value.filter(k => !keys.has(k))
  }

  return { save, forget, currentSong, isPlaying, playError, positionMs, durationMs, volume, shuffle, repeatMode, init, reset, setQueue, updateSong, play, playAll, playPlaylist, syncPlaylist, upNext, jump: go, playNext, removeFromQueue, next: () => advance(false), prev, toggleShuffle, cycleRepeat, toggle, seek, setVolume }
}
