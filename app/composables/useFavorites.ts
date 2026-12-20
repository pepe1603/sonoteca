import type { PlayerSong } from './usePlayer'

const ids = ref(new Set<string>())
const version = ref(0)

export function useFavorites() {
  const auth = useAuth()
  const toast = useToast()

  async function load() {
    try {
      ids.value = new Set((await $fetch<{ id: string }[]>('/api/favorites')).map(s => s.id))
    } catch (e) {
      auth.expire(e)
    }
  }

  function clear() {
    ids.value = new Set()
  }

  const has = (songId?: string) => !!songId && ids.value.has(songId)

  async function toggle(song: PlayerSong) {
    const adding = !has(song.id)
    const next = new Set(ids.value)
    if (adding) next.add(song.id)
    else next.delete(song.id)
    ids.value = next
    try {
      await $fetch(`/api/favorites/${encodeURIComponent(song.id)}`, { method: adding ? 'PUT' : 'DELETE' })
      version.value++
      toast.success(adding ? `«${song.title}» añadida a Favoritos.` : `«${song.title}» quitada de Favoritos.`)
    } catch (e) {
      auth.expire(e)
      await load()
      toast.error('No se pudo actualizar Favoritos.', () => toggle(song))
    }
  }

  return { has, toggle, load, clear, version }
}
