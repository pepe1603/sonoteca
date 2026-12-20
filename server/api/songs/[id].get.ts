import { defineEventHandler, getRouterParam } from 'h3'
import { songInfo } from '../../services/edit-song'

export default defineEventHandler(event => songInfo(getRouterParam(event, 'id')!))
