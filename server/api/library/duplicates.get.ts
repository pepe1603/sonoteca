import { defineEventHandler } from 'h3'
import { findDuplicates } from '../../services/duplicates'

export default defineEventHandler(() => findDuplicates())
