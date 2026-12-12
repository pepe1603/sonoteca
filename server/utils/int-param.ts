import { createError } from 'h3'

export function intParam(value: unknown, name: string, min: number, max: number): number | undefined {
  if (value === undefined) return undefined
  const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN
  if (!Number.isSafeInteger(n) || n < min || n > max) {
    throw createError({ statusCode: 400, statusMessage: `Invalid ${name}` })
  }
  return n
}
