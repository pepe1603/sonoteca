import type { PlayerSong } from './usePlayer'

const menuSong = shallowRef<PlayerSong | null>(null)
const removed = shallowRef<string[]>([])

export function useSongMenu() {
  return { menuSong, removed }
}
