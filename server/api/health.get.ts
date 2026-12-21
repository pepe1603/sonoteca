import { healthRepository } from '../repositories'

export default defineEventHandler(() => ({
  status: healthRepository.ping() ? 'ok' : 'error',
  uptimeMs: Math.round(process.uptime() * 1000),
  timestamp: new Date().toISOString(),
  counts: healthRepository.counts(),
}))
