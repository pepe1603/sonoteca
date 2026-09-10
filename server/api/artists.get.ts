import { db } from '../../database'
import { artists } from '../../database/schema'

export default defineEventHandler(async () => {
  const results = db.select().from(artists).all()
  return results
})
