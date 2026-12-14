import { defineEventHandler } from 'h3'
import { excludedFileRepository } from '../../repositories'

export default defineEventHandler(() => ({ count: excludedFileRepository.countExcluded() }))
