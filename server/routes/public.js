import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { verifyStreetlightImage } from '../services/image-verification.js'
import { uploadPhotoForVerification } from '../middleware/upload.js'
import { statsGlobal } from '../repositories/complaints.js'
import { countUsers } from '../repositories/users.js'
import { COMPLAINT_CATEGORIES, COMPLAINT_STATUSES } from '../utils/validate.js'
import { findPoleByCode } from '../repositories/directory.js'
import { publicPole } from '../utils/serialize.js'

const router = Router()

router.get('/stats', async (req, res) => {
  const stats = await statsGlobal()
  res.json({
    total: stats.total,
    resolved: stats.resolved,
    inProgress: stats.inProgress,
    pending: stats.pending,
    resolutionRate: stats.resolutionRate,
    avgResolutionHours: stats.avgResolutionHours,
    citizens: await countUsers({ role: 'citizen' }),
  })
})

router.get('/meta', (req, res) => {
  res.json({ categories: COMPLAINT_CATEGORIES, statuses: COMPLAINT_STATUSES })
})

const poleLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many pole lookups. Please wait a moment and try again.' },
})

/**
 * GET /api/public/poles/:code
 * Resolves a printed pole QR code to the location details the complaint form
 * pre-fills. Only public pole fields are returned (never internal notes), and an
 * unknown code is a friendly 404 for the scanner and manual entry paths.
 */
router.get('/poles/:code', poleLimiter, async (req, res) => {
  const code = String(req.params.code || '').trim()
  if (!code || code.length > 30) {
    return res.status(404).json({
      message: 'That QR code is not linked to a registered GlowFix pole.',
    })
  }

  const pole = await findPoleByCode(code)
  if (!pole) {
    return res.status(404).json({
      message: 'That pole is not in the GlowFix register. Check the number printed on the pole.',
    })
  }

  return res.json({ pole: publicPole(pole) })
})

const verifyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many image checks. Please wait a moment and try again.' },
})

/**
 * POST /api/public/verify-image
 * Multipart upload (`photo`) analysed by the backend vision model. Returns
 * whether the photo shows streetlight content. Nothing is written to disk.
 */
router.post('/verify-image', verifyLimiter, uploadPhotoForVerification, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Choose a photo to verify.' })
  }

  try {
    const result = await verifyStreetlightImage(req.file)
    const verified = result.accepted

    return res.json({
      verified,
      isStreetlight: verified,
      confidence: result.confidence,
      model: result.model,
      matchedLabel: result.matchedLabel,
      message: verified
        ? 'Streetlight detected! Your image is verified. You can continue.'
        : 'No relevant streetlight detected. Please upload a streetlight-related image.',
    })
  } catch (error) {
    if (error?.code === 'verification_disabled') {
      return res.status(503).json({
        message: 'Image verification is currently unavailable on this server.',
      })
    }
    if (error?.code === 'verification_timeout') {
      return res.status(503).json({
        message: 'Image verification is starting up. Please try again in a moment.',
      })
    }
    console.error('[vision] verification failed:', error?.message || error)
    return res.status(503).json({
      message:
        'We could not verify that image right now. Please try again, or submit the report without a photo.',
    })
  }
})

export default router
