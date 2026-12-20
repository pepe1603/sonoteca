import { createError } from 'h3'
import { db } from '../database'
import { albumRepository, artistRepository, cleanupRepository, songRepository } from '../repositories'

const bad = (message: string): never => {
  throw createError({ statusCode: 400, statusMessage: message })
}

function name(value: unknown, field: string, max: number): string | null | undefined {
  if (value === undefined) return undefined
  if (value === null) return null
  if (typeof value !== 'string') return bad(`${field} must be a string`)
  const text = value.trim()
  if (text.length > max) return bad(`${field} is too long`)
  return text || null
}

export function songInfo(songId: string) {
  const song = songRepository.getSongById(songId)
  if (!song) throw createError({ statusCode: 404, statusMessage: 'Song not found' })
  const artist = song.artistId ? artistRepository.getArtistById(song.artistId) : undefined
  const album = song.albumId ? albumRepository.getAlbumById(song.albumId) : undefined
  return {
    id: song.id,
    title: song.title,
    artistName: artist?.name ?? null,
    albumTitle: album?.title ?? null,
    albumId: song.albumId,
    trackNumber: song.trackNumber,
  }
}

export function editSong(songId: string, body: unknown) {
  const before = songRepository.getSongById(songId)
  if (!before) throw createError({ statusCode: 404, statusMessage: 'Song not found' })
  if (!body || typeof body !== 'object' || Array.isArray(body)) return bad('Invalid body')
  const input = body as Record<string, unknown>

  const title = name(input.title, 'title', 300)
  if (title === null) bad('title cannot be empty')
  const artistName = name(input.artist, 'artist', 200)
  const albumTitle = name(input.album, 'album', 200)
  const { trackNumber } = input
  if (trackNumber !== undefined && trackNumber !== null && (!Number.isInteger(trackNumber) || (trackNumber as number) < 1 || (trackNumber as number) > 999)) {
    bad('trackNumber must be an integer from 1 to 999')
  }

  const artistId = artistName === undefined ? before.artistId : artistName ? artistRepository.findOrCreateArtist(artistName).id : null
  const albumChanged = albumTitle !== undefined || artistName !== undefined
  let albumId = before.albumId
  if (albumChanged) {
    const currentAlbum = before.albumId ? albumRepository.getAlbumById(before.albumId) : undefined
    const wanted = albumTitle === undefined ? currentAlbum?.title : albumTitle
    const artist = artistId ? artistRepository.getArtistById(artistId) : undefined
    albumId = wanted ? albumRepository.findOrCreateAlbum({ title: wanted, artistId, artistName: artist?.name ?? null }).id : null
  }

  songRepository.updateSong(songId, {
    ...(title !== undefined && { title: title as string }),
    artistId,
    albumId,
    ...(trackNumber !== undefined && { trackNumber: trackNumber as number | null }),
  })

  const albumIds = new Set<string>()
  const artistIds = new Set<string>()
  if (before.albumId && before.albumId !== albumId) albumIds.add(before.albumId)
  if (before.artistId && before.artistId !== artistId) artistIds.add(before.artistId)
  if (albumIds.size || artistIds.size) db.transaction(tx => cleanupRepository.pruneOrphans(tx, albumIds, artistIds))

  return songInfo(songId)
}
