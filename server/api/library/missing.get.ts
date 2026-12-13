import { defineEventHandler } from 'h3'
import { findMissing } from '../../services/missing'

export default defineEventHandler(() => findMissing())
