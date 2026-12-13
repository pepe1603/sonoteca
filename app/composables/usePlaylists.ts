export interface Playlist { id: string, name: string, songCount: number }

const playlists = ref<Playlist[]>([])
let req = 0

export function usePlaylists() {
  async function loadPlaylists() {
    const id = ++req
    const list = await $fetch<Playlist[]>('/api/playlists')
    if (id === req) playlists.value = list
  }
  function clearPlaylists() {
    req++
    playlists.value = []
  }
  return { playlists, loadPlaylists, clearPlaylists }
}
