import { beforeAll, describe, expect, it } from 'vitest'
import { migrateTestDb } from './helpers'
import { artistRepository, healthRepository } from '../server/repositories'

beforeAll(migrateTestDb)

describe('healthRepository', () => {
  it('responde al ping y cuenta filas', () => {
    expect(healthRepository.ping()).toBe(true)
    expect(healthRepository.counts().artists).toBe(0)
    artistRepository.createArtist('Queen')
    expect(healthRepository.counts().artists).toBe(1)
  })
})
