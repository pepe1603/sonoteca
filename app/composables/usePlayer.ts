export interface PlayerSong {
  id: string
  title: string
  artistName: string
  albumTitle: string | null
  durationMs: number
  format: string
  audioFileId: string
}

const currentSong = ref<PlayerSong | null>(null)
const isPlaying = ref(false)
const positionMs = ref(0)
const durationMs = ref(0)
const volume = ref(70)

let audio: HTMLAudioElement | null = null
let lastSave = 0
let initialized = false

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
      shuffle: false,
      repeatMode: 'off',
    },
  }).catch(useAuth().expire)
}

let saveTimer: ReturnType<typeof setTimeout> | undefined
function saveSoon() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(save, 500)
}

function load(song: PlayerSong, startMs: number) {
  if (!audio) return
  currentSong.value = song
  audio.src = `/api/audio/${song.audioFileId}/stream`
  durationMs.value = song.durationMs
  positionMs.value = startMs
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
    if (isPlaying.value && Date.now() - lastSave > 3000) save()
  })
  audio.addEventListener('durationchange', () => {
    if (audio && Number.isFinite(audio.duration)) durationMs.value = audio.duration * 1000
  })
  audio.addEventListener('play', () => { isPlaying.value = true })
  audio.addEventListener('pause', () => { isPlaying.value = false; save() })
  audio.addEventListener('ended', () => { isPlaying.value = false; save() })
  audio.addEventListener('error', () => { if (currentSong.value) useAuth().check() })

  try {
    const state = await $fetch<any>('/api/playback')
    if (!state) return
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
  if (audio) {
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
    audio = null
  }
  initialized = false
}

export function usePlayer() {

  function play(song: PlayerSong) {
    if (!audio) return
    load(song, 0)
    audio.play().catch(() => {})
  }

  function toggle() {
    if (!audio || !currentSong.value) return
    if (audio.paused) audio.play().catch(() => {})
    else audio.pause()
  }

  function seek(ms: number) {
    if (!audio) return
    audio.currentTime = ms / 1000
    positionMs.value = ms
    saveSoon()
  }

  function setVolume(v: number) {
    volume.value = Math.min(100, Math.max(0, v))
    if (audio) audio.volume = volume.value / 100
    saveSoon()
  }

  return { currentSong, isPlaying, positionMs, durationMs, volume, init, reset, play, toggle, seek, setVolume }
}
