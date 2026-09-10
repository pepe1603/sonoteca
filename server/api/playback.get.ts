import { db } from '../../database'
import { playbackState } from '../../database/schema'

export default defineEventHandler(async () => {
  const state = db.select()
    .from(playbackState)
    .where((playbackState) => playbackState.id === 'default')
    .get()

  return state || null
})
