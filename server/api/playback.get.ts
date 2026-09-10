import { playbackRepository } from '../repositories'

export default defineEventHandler(async () => {
  return playbackRepository.getPlaybackState() ?? null
})