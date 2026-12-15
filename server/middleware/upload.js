import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import multer from 'multer'
import { config } from '../config.js'
import { badRequest } from '../utils/http.js'

fs.mkdirSync(config.uploadDir, { recursive: true })

const ALLOWED = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, config.uploadDir),
  filename: (req, file, cb) => {
    const ext = ALLOWED[file.mimetype] || path.extname(file.originalname).toLowerCase() || '.jpg'
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`)
  },
})

export const uploadPhotos = multer({
  storage,
  limits: { fileSize: config.maxUploadBytes, files: config.maxPhotos },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED[file.mimetype]) {
      return cb(badRequest('Photos must be JPG, PNG or WebP images.', { photos: 'Use a JPG, PNG or WebP image.' }))
    }
    return cb(null, true)
  },
}).array('photos', config.maxPhotos)

/**
 * Single-photo upload held in memory, used for verification before anything is
 * written to disk. Enforces the same type and size limits as a real upload.
 */
export const uploadPhotoForVerification = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED[file.mimetype]) {
      return cb(badRequest('Photos must be JPG, PNG or WebP images.', { photo: 'Use a JPG, PNG or WebP image.' }))
    }
    return cb(null, true)
  },
}).single('photo')

export function removeUploadedFiles(files = []) {
  for (const file of files) {
    fs.promises.unlink(path.join(config.uploadDir, file.filename)).catch(() => {})
  }
}

export function removeUploadByUrl(url) {
  if (typeof url !== 'string' || !url.startsWith('/uploads/')) return
  const file = path.join(config.uploadDir, path.basename(url))
  fs.promises.unlink(file).catch(() => {})
}
