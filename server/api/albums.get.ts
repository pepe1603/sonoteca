import { db } from '../../database'
import { albums } from '../../database/schema'

export default defineEventHandler(async () => {
  const results = db.select().from(albums).all()
  return results
})
