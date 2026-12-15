import { Router } from 'express'
import { config } from '../config.js'
import { loadUser, requireAuth, requireRole } from '../middleware/auth.js'
import { removeUploadedFiles, uploadPhotos } from '../middleware/upload.js'
import {
  createComplaint,
  findComplaintById,
  listForCitizen,
  statsForCitizen,
} from '../repositories/complaints.js'
import { publicComplaint, publicComplaintSummary } from '../utils/serialize.js'
import { validateComplaint } from '../utils/validate.js'
import { HttpError, forbidden, notFound } from '../utils/http.js'

const router = Router()

router.use(requireAuth, loadUser)

router.post('/', uploadPhotos, async (req, res) => {
  const files = req.files || []

  try {
    if (req.user.role !== 'citizen') {
      throw forbidden('Only citizen accounts can submit fault reports.')
    }

    const { values, errors } = validateComplaint(req.body)
    if (Object.keys(errors).length) {
      throw new HttpError(400, 'Please fix the highlighted fields.', errors)
    }

    const complaint = await createComplaint({
      citizenId: req.user.id,
      citizenName: req.user.name,
      citizenEmail: req.user.email,
      citizenPhone: req.user.phone || '',
      title: values.title,
      category: values.category,
      location: {
        address: values.address,
        landmark: values.landmark,
        ward: values.ward,
        street: values.street,
      },
      poleNumber: values.poleNumber,
      coordinates: values.coordinates,
      description: values.description,
      photos: files.map((file) => `/uploads/${file.filename}`),
    })

    res.status(201).json({
      complaint: publicComplaint(complaint),
      message: `Report ${complaint.reference} submitted. Our crew will take it from here.`,
    })
  } catch (error) {
    removeUploadedFiles(files)
    throw error
  }
})

router.get('/mine', async (req, res) => {
  const result = await listForCitizen(req.user.id, {
    status: req.query.status,
    q: req.query.q,
    page: Number(req.query.page) || 1,
    limit: Math.min(Number(req.query.limit) || 8, 50),
  })

  res.json({
    ...result,
    items: result.items.map(publicComplaintSummary),
  })
})

router.get('/stats/mine', async (req, res) => {
  const stats = await statsForCitizen(req.user.id)
  res.json({ ...stats, recent: stats.recent.map(publicComplaintSummary) })
})

router.get('/:id', async (req, res) => {
  const complaint = await findComplaintById(req.params.id)
  if (!complaint) throw notFound('That complaint could not be found.')

  // Citizens only ever see their own reports; staff use the control room
  // endpoints under /api/admin and /api/technician instead.
  if (complaint.citizenId !== req.user.id) {
    throw forbidden('You can only view your own reports.')
  }

  res.json({ complaint: publicComplaint(complaint) })
})

export default router
