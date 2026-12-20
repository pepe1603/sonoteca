import type { PlayerSong } from './usePlayer'

const menuSong = shallowRef<PlayerSong | null>(null)
const removed = shallowRef<string[]>([])
const edited = shallowRef<Partial<PlayerSong> & { id: string } | null>(null)

export function useSongMenu() {
  return { menuSong, removed, edited }
}
