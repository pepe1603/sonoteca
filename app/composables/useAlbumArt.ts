import { findArt, type ArtAlbum } from '../utils/library'

const albums = shallowRef<ArtAlbum[]>([])

export function useAlbumArt() {
  function setArt(list: ArtAlbum[]) {
    albums.value = list
  }
  const artFor = (song: { albumId?: string | null, albumTitle: string | null, artistName: string | null }) => findArt(albums.value, song)
  return { setArt, artFor }
}
