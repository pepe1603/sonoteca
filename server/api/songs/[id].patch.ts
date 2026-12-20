import { defineEventHandler, getRouterParam, readBody } from 'h3'
import { editSong } from '../../services/edit-song'

export default defineEventHandler(async event => editSong(getRouterParam(event, 'id')!, await readBody(event).catch(() => null)))
