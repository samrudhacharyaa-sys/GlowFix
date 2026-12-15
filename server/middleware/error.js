import multer from 'multer'
import { HttpError } from '../utils/http.js'

export function notFoundHandler(req, res) {
  res.status(404).json({ message: 'Endpoint not found.' })
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error)

  if (error instanceof multer.MulterError) {
    const message =
      error.code === 'LIMIT_FILE_SIZE'
        ? 'Each photo must be 5 MB or smaller.'
        : error.code === 'LIMIT_UNEXPECTED_FILE' || error.code === 'LIMIT_FILE_COUNT'
          ? 'You can attach up to 3 photos.'
          : 'That upload could not be processed.'
    return res.status(400).json({ message, errors: { photos: message } })
  }

  if (error instanceof HttpError) {
    return res.status(error.status).json({
      message: error.message,
      ...(error.errors ? { errors: error.errors } : {}),
      ...(error.twoFactorRequired ? { twoFactorRequired: true } : {}),
    })
  }

  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'The request body was not valid JSON.' })
  }

  console.error('[api] Unhandled error:', error)
  return res.status(500).json({ message: 'Something went wrong on our side. Please try again.' })
}
