<script setup lang="ts">
import { ChevronLeft, ChevronRight, Disc3, FolderOpen, Grid2x2, Star, House, ImagePlus, KeyRound, List, ListMusic, LogOut, MicVocal, Moon, Music, Search, Settings, Sun, Tags } from 'lucide-vue-next'
import type { PlayerSong } from './composables/usePlayer'
import { formatDuration } from './utils/format'
import { filterAlbums, filterArtists, loadAllPages } from './utils/library'
import { joinTabs } from './utils/tabs'
import type { AlbumItem } from './components/AlbumGrid.vue'
import type { ArtistItem } from './components/ArtistList.vue'

interface GenreItem { id: string, name: string, songCount: number }

const PAGE = 100
const player = usePlayer()
const auth = useAuth()
const toast = useToast()
const { authed, mustChange, demo } = auth
const ready = computed(() => authed.value === true && !mustChange.value)
const changingPassword = ref(false)
const { currentSong } = player
const { theme, init: initTheme, toggle: toggleTheme } = useTheme()
const { setArt } = useAlbumArt()
const { loadPlaylists, clearPlaylists } = usePlaylists()

const q = ref('')
const songs = ref<PlayerSong[]>([])
const loading = ref(false)
const error = ref('')
const hasMore = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
let req = 0
let loadedQ = ''

const TABS = [
  { id: 'home', label: 'Inicio', hint: '' },
  { id: 'songs', label: 'Canciones', hint: 'Buscar canciones…' },
  { id: 'albums', label: 'Álbumes', hint: 'Buscar álbumes o artistas…' },
  { id: 'artists', label: 'Artistas', hint: 'Buscar artistas…' },
  { id: 'genres', label: 'Géneros', hint: '' },
  { id: 'recent', label: 'Recientes', hint: '' },
  { id: 'favorites', label: 'Favoritos', hint: '' },
  { id: 'playlists', label: 'Playlists', hint: '' },
  { id: 'library', label: 'Biblioteca', hint: '' },
] as const
type Tab = typeof TABS[number]['id']
const tab = ref<Tab>('home')
const album = ref<AlbumItem | null>(null)
const artist = ref<ArtistItem | null>(null)
const genre = ref<GenreItem | null>(null)
const adding = ref<PlayerSong | null>(null)
const deleting = ref<PlayerSong | null>(null)
const { menuSong, removed, edited } = useSongMenu()
const editing = ref<PlayerSong | null>(null)
const favorites = useFavorites()
const queueOpen = ref(false)
const expanded = ref(false)
const playlistId = ref<string | null>(null)
const albumView = ref<'grid' | 'list'>('grid')
const scroller = ref<HTMLElement | null>(null)
const uploading = ref(false)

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

function changeCover(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  const current = album.value
  input.value = ''
  if (file && current) uploadCover(current, file)
}

async function uploadCover(target: AlbumItem, file: File) {
  uploading.value = true
  try {
    await $fetch(`/api/albums/${encodeURIComponent(target.id)}/artwork`, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } })
    await albums.load()
    if (album.value?.id === target.id) album.value = albums.items.value.find((a) => a.id === target.id) ?? target
    toast.success('Portada actualizada.')
  } catch (err) {
    auth.expire(err)
    toast.error('No se pudo cambiar la portada.', () => uploadCover(target, file))
  } finally {
    uploading.value = false
  }
}
const artists = useRemote<ArtistItem>('/api/artists')
const genres = useRemote<GenreItem>('/api/genres')
watch(albums.items, setArt)
const shownAlbums = computed(() => filterAlbums(albums.items.value, q.value))
const shownArtists = computed(() => filterArtists(artists.items.value, q.value))
const emptyText = (what: string) => q.value.trim() ? `Sin resultados para «${q.value.trim()}».` : `No hay ${what}.`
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

const title = computed(() => TABS.find(t => t.id === tab.value)!.label)
const inLibrary = computed(() => ['library', 'playlists', 'favorites', 'artists', 'genres'].includes(tab.value))
const SECTIONS = [
  { id: 'playlists', label: 'Playlists', icon: ListMusic },
  { id: 'favorites', label: 'Favoritos', icon: Star },
  { id: 'artists', label: 'Artistas', icon: MicVocal },
  { id: 'genres', label: 'Géneros', icon: Tags },
  { id: 'library', label: 'Carpetas', icon: FolderOpen },
] as const
const libraryMenu = ref(false)
const searching = ref(false)
const BOTTOM = [
  { id: 'home', label: 'Inicio', icon: House },
  { id: 'songs', label: 'Canciones', icon: Music },
  { id: 'albums', label: 'Álbumes', icon: Disc3 },
  { id: 'search', label: 'Buscar', icon: Search },
  { id: 'library', label: 'Biblioteca', icon: FolderOpen },
] as const
const bottomActive = computed(() => searching.value && tab.value === 'songs' ? 'search' : inLibrary.value ? 'library' : tab.value)

function goTab(t: Tab) {
  searching.value = false
  album.value = null
  artist.value = null
  genre.value = null
  playlistId.value = null
  libraryMenu.value = false
  tab.value = t
}

async function focusSearch() {
  if (!hint.value || album.value || artist.value) goTab('songs')
  await nextTick()
  Array.from(document.querySelectorAll<HTMLInputElement>('[data-search]')).find(el => el.offsetParent)?.focus()
}

function goBottom(id: typeof BOTTOM[number]['id']) {
  if (id !== 'search') {
    goTab(id)
    libraryMenu.value = id === 'library'
    return
  }
  goTab('songs')
  searching.value = true
  focusSearch()
}

function openPlaylist(id: string | null) {
  goTab('playlists')
  playlistId.value = id
}

async function createPlaylist() {
  openPlaylist(null)
  await nextTick()
  document.getElementById('new-playlist')?.focus()
}

watch([tab, album, artist, genre, playlistId, libraryMenu],() => scroller.value?.scrollTo(0, 0))

function onKey(e: KeyboardEvent) {
  if (!authed.value || e.defaultPrevented) return
  const target = e.target as HTMLElement
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    if (!document.querySelector('dialog[open]')) focusSearch()
  } else if (e.code === 'Space' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !target.closest('input, textarea, select, button, a, summary, dialog, [contenteditable]')) {
    e.preventDefault()
    player.toggle()
  }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

function onScanned() {
  albums.clear()
  artists.clear()
  genres.clear()
  albums.load()
  load(true)
}

watch(removed, (ids) => {
  songs.value = songs.value.filter(s => !ids.includes(s.audioFileId))
  for (const list of [albums, artists, genres]) if (list.loaded.value) list.load()
  loadPlaylists().catch(auth.expire)
})

const loadEverySong = () => loadAllPages((offset, limit) => $fetch<PlayerSong[]>('/api/songs', { query: { q: loadedQ || undefined, limit, offset } }))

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
    if (!reset && !hasMore.value) toast.success(loadedQ ? `Ya se muestran todos los resultados (${songs.value.length}).` : `Ya están cargadas todas las canciones de la biblioteca (${songs.value.length}).`)
  } catch (e) {
    auth.expire(e)
    if (id !== req) return
    error.value = 'No se pudo cargar la biblioteca.'
  } finally {
    if (id === req) loading.value = false
  }
}

watch(edited, (e) => {
  if (!e) return
  songs.value = songs.value.map(s => (s.id === e.id ? { ...s, ...e } as PlayerSong : s))
  for (const list of [albums, artists, genres]) if (list.loaded.value) list.load()
  loadPlaylists().catch(auth.expire)
})

watch(songs, l => player.setQueue(l))

watch(q, () => {
  clearTimeout(timer)
  if (tab.value !== 'songs') return
  timer = setTimeout(() => load(true), 250)
})

const password = ref('')
const confirmLogout = ref(false)
const loginError = ref('')
const busy = ref(false)

async function submit() {
  busy.value = true
  loginError.value = await auth.login(password.value)
  busy.value = false
  password.value = ''
}

async function logout() {
  try {
    await auth.logout()
  } catch {
    toast.error('No se pudo cerrar la sesión.', logout)
  }
}

watch(ready, (ok) => {
  if (ok) {
    player.init()
    favorites.load()
    load(true)
    albums.load()
    loadPlaylists().catch(auth.expire)
  } else {
    req++
    toast.clear()
    player.reset()
    favorites.clear()
    songs.value = []
    q.value = ''
    tab.value = 'home'
    adding.value = null
    deleting.value = null
    editing.value = null
    changingPassword.value = false
    menuSong.value = null
    queueOpen.value = false
    expanded.value = false
    playlistId.value = null
    clearPlaylists()
    setArt([])
    albums.clear()
    artists.clear()
    genres.clear()
    hasMore.value = false
    error.value = ''
    loading.value = false
  }
})
const blocked = ref(false)
let tabs: ReturnType<typeof joinTabs>

function useHere() {
  tabs.take()
  setTimeout(() => location.reload(), 200)
}

onMounted(async () => {
  initTheme()
  tabs = joinTabs('sonoteca', () => {
    player.save()
    player.reset()
    blocked.value = true
  })
  if (await tabs.ready) auth.check()
  else blocked.value = true
})
</script>

<template>
  <Toasts />
  <ChangePassword v-if="authed && (mustChange || changingPassword)" :forced="mustChange" @close="changingPassword = false" />

  <main v-if="blocked" class="flex min-h-dvh flex-col items-center justify-center gap-4 p-4 text-center">
    <img src="/favicon.svg" alt="" class="size-14">
    <p class="text-2xl font-extrabold tracking-tight">Sonoteca</p>
    <h1 class="text-xl font-bold">La app está abierta en otra pestaña</h1>
    <p class="text-sm text-fg-2">Para que la música no suene dos veces, solo funciona en una a la vez.</p>
    <button type="button" class="btn btn-accent" autofocus @click="useHere">Usar aquí</button>
  </main>

  <div v-else-if="authed === false" class="relative flex min-h-dvh items-center justify-center overflow-hidden p-4">
    <div class="pointer-events-none absolute -left-40 -top-40 size-[34rem] rounded-full bg-[rgb(250_36_60/.3)] blur-[110px]" aria-hidden="true" />
    <div class="pointer-events-none absolute -bottom-40 -right-32 size-[30rem] rounded-full bg-[rgb(120_70_255/.22)] blur-[110px]" aria-hidden="true" />
    <form class="relative flex w-full max-w-xs flex-col gap-3" @submit.prevent="submit">
      <img src="/favicon.svg" alt="" class="size-16 self-center">
      <h1 class="text-center text-5xl font-extrabold tracking-tight">Sonoteca</h1>
      <p class="mb-4 text-center font-bold text-accent">Tu música. Tu espacio.</p>
      <label for="pw" class="text-sm text-fg-2">Contraseña</label>
      <input id="pw" v-model="password" class="input" type="password" autocomplete="current-password" required autofocus>
      <p v-if="loginError" role="alert" class="err text-sm">{{ loginError }}</p>
      <button type="submit" class="btn btn-accent" :disabled="busy">Entrar</button>
      <p class="mt-4 text-center text-xs text-fg-3">Una plataforma personal de streaming musical, creada para gestionar, organizar y disfrutar tu propia biblioteca musical.</p>
    </form>
  </div>

  <div v-else-if="ready" class="flex h-dvh overflow-hidden">
    <AppSidebar v-model:q="q" class="hidden lg:flex" :tab="tab" :playlist-id="playlistId" :hint="!album && !artist ? hint : ''" @go="goTab" @open="openPlaylist" @create="createPlaylist" />

    <div class="relative min-w-0 flex-1">
      <main ref="scroller" class="h-full overflow-y-auto overscroll-contain" :class="currentSong ? 'pb-[calc(9rem+env(safe-area-inset-bottom))] lg:pb-24' : 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-24'">
        <header class="glass sticky top-0 z-10 border-b border-divider bg-player pt-[env(safe-area-inset-top)]">
          <div class="flex items-center gap-1 px-4 py-2 lg:px-8">
            <button v-if="inLibrary && !libraryMenu && !artist && !genre && !playlistId" type="button" class="icon-btn -ml-2 lg:hidden" aria-label="Volver a Biblioteca" @click="goBottom('library')">
              <ChevronLeft :size="24" :stroke-width="2" />
            </button>
            <h1 class="min-w-0 flex-1 truncate text-2xl font-bold tracking-tight">
              <template v-if="tab === 'library' && !libraryMenu"><span class="lg:hidden">Carpetas</span><span class="max-lg:hidden">{{ title }}</span></template>
              <template v-else-if="libraryMenu"><span class="lg:hidden">Biblioteca</span><span class="max-lg:hidden">{{ title }}</span></template>
              <template v-else>{{ title }}</template>
            </h1>
            <button v-if="tab === 'albums' && !album" type="button" class="icon-btn" :aria-label="albumView === 'grid' ? 'Ver como lista' : 'Ver como cuadrícula'" @click="albumView = albumView === 'grid' ? 'list' : 'grid'">
              <component :is="albumView === 'grid' ? List : Grid2x2" :size="18" :stroke-width="1.75" />
            </button>
            <button type="button" class="icon-btn" aria-label="Cola" aria-haspopup="dialog" @click="queueOpen = true"><ListMusic :size="18" :stroke-width="1.75" /></button>
            <button type="button" class="icon-btn" aria-label="Ajustes" title="Ajustes" popovertarget="settings"><Settings :size="18" :stroke-width="1.75" /></button>
            <div id="settings" popover aria-label="Ajustes" class="glass inset-auto right-3 top-[calc(3.5rem+env(safe-area-inset-top))] m-0 w-56 rounded-xl border border-line bg-modal p-1 text-fg shadow-lg lg:right-8">
              <button type="button" class="row text-sm" popovertarget="settings" popovertargetaction="hide" @click="toggleTheme">
                <component :is="theme === 'dark' ? Sun : Moon" :size="18" :stroke-width="1.75" aria-hidden="true" /> {{ theme === 'dark' ? 'Usar tema claro' : 'Usar tema oscuro' }}
              </button>
              <button v-if="!demo" type="button" class="row text-sm" popovertarget="settings" popovertargetaction="hide" @click="changingPassword = true">
                <KeyRound :size="18" :stroke-width="1.75" aria-hidden="true" /> Cambiar contraseña
              </button>
              <button v-if="!demo" type="button" class="row text-sm" popovertarget="settings" popovertargetaction="hide" @click="confirmLogout = true">
                <LogOut :size="18" :stroke-width="1.75" aria-hidden="true" /> Cerrar sesión
              </button>
            </div>
          </div>
          <div v-if="!album && !artist && hint" class="px-4 pb-2 lg:hidden">
            <input v-model="q" data-search type="search" class="input" :placeholder="hint" :aria-label="hint">
          </div>
        </header>
        <p v-if="demo" class="bg-accent/10 px-4 py-1.5 text-center text-xs text-fg-2">Demo de solo lectura: puedes escuchar y explorar, pero no modificar la biblioteca.</p>

        <div class="mx-auto max-w-6xl py-3">
          <HomePanel v-if="tab === 'home'" @go="goTab" />
          <template v-else-if="tab === 'songs'">
            <p v-if="error" role="alert" class="msg err">
              {{ error }} <button type="button" class="btn" @click="load(true)">Reintentar</button>
            </p>
            <Skeleton v-else-if="loading && !songs.length" />
            <p v-else-if="!songs.length" class="msg">{{ emptyText('canciones') }}</p>

            <PlayButtons v-if="songs.length" class="px-4 pb-2 lg:px-8" :songs="songs" :load-all="hasMore ? loadEverySong : undefined" />
            <ul v-if="songs.length" class="list">
              <li v-for="(s, i) in songs" :key="s.audioFileId">
                <SongRow :song="s" :number="i + 1" :active="currentSong?.audioFileId === s.audioFileId" @play="player.play" />
              </li>
            </ul>

            <div v-if="songs.length && hasMore" class="p-4 text-center">
              <button type="button" class="btn" :disabled="loading" @click="load(false)">
                {{ loading ? 'Cargando…' : 'Cargar más' }}
              </button>
            </div>
          </template>

          <template v-else-if="tab === 'albums'">
            <SongDetail v-if="album" :key="album.id" :query="{ albumId: album.id }" :title="album.title" :subtitle="album.artistName ?? ''" @back="album = null">
              <template #art>
                <Cover :id="album.id" :title="album.title" :has-artwork="album.hasArtwork" :version="album.updatedAt" />
              </template>
              <label class="btn mt-2 cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent" :class="{ 'pointer-events-none opacity-40': uploading }">
                <ImagePlus :size="16" :stroke-width="1.75" aria-hidden="true" /> {{ uploading ? 'Subiendo…' : 'Cambiar portada' }}
                <input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp,image/gif" :disabled="uploading" @change="changeCover">
              </label>
            </SongDetail>
            <template v-else>
              <p v-if="albums.error.value" role="alert" class="msg err">
                {{ albums.error.value }} <button type="button" class="btn" @click="albums.load()">Reintentar</button>
              </p>
              <Skeleton v-else-if="albums.loading.value && !albums.loaded.value" grid />
              <p v-else-if="!shownAlbums.length" class="msg">{{ emptyText('álbumes') }}</p>
              <AlbumGrid v-else :albums="shownAlbums" :view="albumView" @open="album = $event" />
            </template>
          </template>

          <template v-else-if="tab === 'artists'">
            <SongDetail v-if="artist" :key="artist.id" :query="{ artistId: artist.id }" :title="artist.name" :subtitle="`${artist.albumCount} ${artist.albumCount === 1 ? 'álbum' : 'álbumes'} · ${artist.songCount} ${artist.songCount === 1 ? 'canción' : 'canciones'}`" @back="artist = null" />
            <template v-else>
              <p v-if="artists.error.value" role="alert" class="msg err">
                {{ artists.error.value }} <button type="button" class="btn" @click="artists.load()">Reintentar</button>
              </p>
              <Skeleton v-else-if="artists.loading.value" />
              <p v-else-if="!shownArtists.length" class="msg">{{ emptyText('artistas') }}</p>
              <ArtistList v-else :artists="shownArtists" @open="artist = $event" />
            </template>
          </template>

          <template v-else-if="tab === 'genres'">
            <SongDetail v-if="genre" :key="genre.id" :query="{ genreId: genre.id }" :title="genre.name" :subtitle="`${genre.songCount} ${genre.songCount === 1 ? 'canción' : 'canciones'}`" @back="genre = null" />
            <template v-else>
              <p v-if="genres.error.value" role="alert" class="msg err">
                {{ genres.error.value }} <button type="button" class="btn" @click="genres.load()">Reintentar</button>
              </p>
              <Skeleton v-else-if="genres.loading.value" />
              <p v-else-if="!genres.items.value.length" class="msg">No hay géneros.</p>
              <ul v-else class="list">
                <li v-for="g in genres.items.value" :key="g.id">
                  <button type="button" class="row !py-3" @click="genre = g">
                    <span class="t"><strong>{{ g.name }}</strong></span>
                    <span class="meta">{{ g.songCount }} {{ g.songCount === 1 ? 'canción' : 'canciones' }}</span>
                  </button>
                </li>
              </ul>
            </template>
          </template>

          <RecentPanel v-else-if="tab === 'recent'" />
          <FavoritesPanel v-else-if="tab === 'favorites'" />
          <template v-else-if="tab === 'library'">
            <nav v-if="libraryMenu" aria-label="Biblioteca" class="lg:hidden">
              <ul class="list">
                <li v-for="s in SECTIONS" :key="s.id">
                  <button type="button" class="row !py-3" @click="goTab(s.id)">
                    <component :is="s.icon" :size="22" :stroke-width="1.75" class="shrink-0 text-accent" aria-hidden="true" />
                    <span class="min-w-0 flex-1 text-lg">{{ s.label }}</span>
                    <ChevronRight :size="18" :stroke-width="1.75" class="shrink-0 text-fg-3" aria-hidden="true" />
                  </button>
                </li>
              </ul>
            </nav>
            <div :class="{ 'max-lg:hidden': libraryMenu }">
              <LibraryPanel @scanned="onScanned" />
            </div>
          </template>
          <PlaylistPanel v-else v-model:open-id="playlistId" />
        </div>
      </main>

      <div class="absolute inset-x-0 bottom-0 z-20">
        <PlayerBar @queue="queueOpen = true" @expand="expanded = true" />
        <nav aria-label="Principal" class="glass grid grid-cols-5 border-t border-line bg-player pb-[env(safe-area-inset-bottom)] lg:hidden">
          <button v-for="b in BOTTOM" :key="b.id" type="button" class="flex flex-col items-center gap-0.5 py-2 text-[10px]" :class="bottomActive === b.id ? 'text-accent' : 'text-fg-3'" :aria-current="bottomActive === b.id ? 'page' : undefined" @click="goBottom(b.id)">
            <component :is="b.icon" :size="22" :stroke-width="1.75" aria-hidden="true" />{{ b.label }}
          </button>
        </nav>
      </div>
    </div>

    <ConfirmDialog v-if="confirmLogout" title="Cerrar sesión" text="¿Seguro que quieres cerrar sesión?" confirm-label="Cerrar sesión" :icon="LogOut" @confirm="logout" @close="confirmLogout = false" />
    <SongMenu v-if="menuSong" :song="menuSong" @add="adding = $event" @edit="editing = $event" @delete="deleting = $event" @close="menuSong = null" />
    <EditSong v-if="editing" :song="editing" @close="editing = null" />
    <DeleteSong v-if="deleting" :song="deleting" @close="deleting = null" />
    <AddToPlaylist v-if="adding" :song="adding" @close="adding = null" />
    <NowPlaying v-if="expanded" @close="expanded = false" @queue="queueOpen = true" />
    <QueuePanel v-if="queueOpen" @close="queueOpen = false" />
  </div>
</template>
