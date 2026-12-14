import { defineEventHandler, getRouterParam } from 'h3'
import { identicalCopies } from '../../../services/delete-song'

export default defineEventHandler((event) => ({
  paths: identicalCopies(getRouterParam(event, 'audioFileId')!).map((copy) => copy.path),
}))
