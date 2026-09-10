import { db } from '../../database'
import { songs, audioFiles, artists, albums } from '../../database/schema'

export default defineEventHandler(async () => {
  const results = db.select({
    id: songs.id,
    title: songs.title,
    artistId: songs.artistId,
    albumId: songs.albumId,
    trackNumber: songs.trackNumber,
    year: songs.year,
    genre: songs.genre,
    durationMs: audioFiles.durationMs,
    format: audioFiles.format,
  })
    .from(songs)
    .leftJoin(audioFiles, (audioFiles) => audioFiles.songId === songs.id)
    .all()

  return results
})
