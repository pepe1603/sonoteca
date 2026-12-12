import { createError } from 'h3'

export function parseName(name: unknown): string {
  if (typeof name !== 'string' || !name.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'Name is required' })
  }
  return name.trim()
}

export function parseDescription(description: unknown): string | null | undefined {
  if (description !== undefined && description !== null && typeof description !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'Description must be a string or null' })
  }
  return description
}
