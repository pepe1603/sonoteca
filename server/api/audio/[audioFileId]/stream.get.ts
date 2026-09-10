import { createError, defineEventHandler, getRequestHeader, getRouterParam, sendStream, setHeader } from 'h3'
import { createReadStream, statSync } from 'node:fs'
import { audioFileRepository } from '../../../repositories'
import { AUDIO_MIME_TYPES } from '../../../../shared/types'

export default defineEventHandler(async (event) => {
  const audioFileId = getRouterParam(event, 'audioFileId')
  if (!audioFileId) {
    throw createError({ statusCode: 400, statusMessage: 'Missing audioFileId' })
  }

  const file = audioFileRepository.getAudioFileById(audioFileId)
  if (!file) {
    throw createError({ statusCode: 404, statusMessage: 'Audio file not found' })
  }

  let stat
  try {
    stat = statSync(file.path)
  } catch {
    throw createError({ statusCode: 404, statusMessage: 'File not found on disk' })
  }

  const total = stat.size
  const mimeType = file.mimeType ?? AUDIO_MIME_TYPES[file.format]
  setHeader(event, 'Accept-Ranges', 'bytes')
  setHeader(event, 'Content-Type', mimeType)

  const rangeHeader = getRequestHeader(event, 'range')
  if (rangeHeader) {
    const range = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim())
    if (!range || (range[1] === '' && range[2] === '')) {
      setHeader(event, 'Content-Range', `bytes */${total}`)
      throw createError({ statusCode: 416, statusMessage: 'Range Not Satisfiable' })
    }

    let start: number
    let end: number
    if (range[1] === '') {
      const suffixLength = parseInt(range[2], 10)
      if (suffixLength <= 0) {
        setHeader(event, 'Content-Range', `bytes */${total}`)
        throw createError({ statusCode: 416, statusMessage: 'Range Not Satisfiable' })
      }
      start = Math.max(0, total - suffixLength)
      end = total - 1
    } else {
      start = parseInt(range[1], 10)
      end = range[2] === '' ? total - 1 : parseInt(range[2], 10)
    }

    if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || start >= total || end < start) {
      setHeader(event, 'Content-Range', `bytes */${total}`)
      throw createError({ statusCode: 416, statusMessage: 'Range Not Satisfiable' })
    }

    if (end >= total) end = total - 1

    const chunkSize = end - start + 1
    setHeader(event, 'Content-Range', `bytes ${start}-${end}/${total}`)
    setHeader(event, 'Content-Length', String(chunkSize))
    event.node.res.statusCode = 206
    return sendStream(event, createReadStream(file.path, { start, end }))
  }

  setHeader(event, 'Content-Length', String(total))
  return sendStream(event, createReadStream(file.path))
})