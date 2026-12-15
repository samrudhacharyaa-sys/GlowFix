/**
 * Field technician API (/api/technician/*).
 *
 * A technician session can only read and update the jobs assigned to it. The
 * assignment is checked on the server for every request, so opening another
 * technician's job URL returns HTTP 403.
 */
import { Router } from 'express'
import { loadUser, requireAuth, requireRole } from '../middleware/auth.js'
import { removeUploadedFiles, uploadPhotos } from '../middleware/upload.js'
import {
  findComplaintById,
  listAssignedTo,
  statsForTechnician,
  updateComplaint,
} from '../repositories/complaints.js'
import { recordAudit } from '../services/audit.js'
import { publicComplaintSummary, technicianComplaint } from '../utils/serialize.js'
import { HttpError, forbidden, notFound } from '../utils/http.js'
import { validateProgress } from '../utils/validate.js'

const router = Router()

router.use(requireAuth, loadUser, requireRole('technician'))

const requireAssigned = async (req) => {
  const complaint = await findComplaintById(req.params.id)
  if (!complaint) throw notFound('That job could not be found.')
  if (complaint.assignment?.technicianId !== req.user.id) {
    throw forbidden('Only the assigned technician can update this job.')
  }
  return complaint
}

router.get('/summary', async (req, res) => {
  res.json(await statsForTechnician(req.user.id))
})

router.get('/jobs', async (req, res) => {
  const result = await listAssignedTo(req.user.id, {
    status: req.query.status,
    q: req.query.q,
    page: Number(req.query.page) || 1,
    limit: Math.min(Number(req.query.limit) || 10, 50),
  })
  res.json({ ...result, items: result.items.map(publicComplaintSummary) })
})

router.get('/jobs/:id', async (req, res) => {
  const complaint = await requireAssigned(req)
  res.json({ complaint: technicianComplaint(complaint) })
})

router.patch('/jobs/:id/progress', async (req, res) => {
  const complaint = await requireAssigned(req)

  const { values, errors } = validateProgress(req.body)
  if (Object.keys(errors).length) {
    throw new HttpError(400, 'Please fix the highlighted fields.', errors)
  }

  if (complaint.status === 'Resolved') {
    throw forbidden('This job is already resolved. An administrator can reopen it if needed.')
  }

  const timestamp = new Date().toISOString()
  const progress = Math.round(values.progress)
  const nextStatus = values.status || (progress >= 100 ? 'Resolved' : 'In Progress')
  const resolved = nextStatus === 'Resolved'

  const updated = await updateComplaint(complaint.id, {
    status: nextStatus,
    resolvedAt: resolved ? complaint.resolvedAt || timestamp : null,
    repair: {
      ...(complaint.repair || {}),
      progress: resolved ? 100 : progress,
      completedAt: resolved ? complaint.repair?.completedAt || timestamp : null,
      updatedBy: req.user.name,
    },
    statusHistory: [
      ...(complaint.statusHistory || []),
      {
        status: nextStatus,
        note: values.note || `Repair progress updated to ${progress}% by the field crew.`,
        changedBy: req.user.name,
        changedByRole: 'admin',
        at: timestamp,
      },
    ],
  })

  await recordAudit({
    actor: req.user,
    action: 'job.progress',
    targetType: 'complaint',
    targetId: complaint.id,
    targetLabel: complaint.reference,
    details: `Progress ${progress}%${resolved ? ' — resolved' : ''}`,
  })

  res.json({ complaint: technicianComplaint(updated), message: 'Job updated.' })
})

router.post('/jobs/:id/photos', uploadPhotos, async (req, res) => {
  const files = req.files || []

  try {
    const complaint = await requireAssigned(req)
    const urls = files.map((file) => `/uploads/${file.filename}`)

    const updated = await updateComplaint(complaint.id, {
      repair: {
        ...(complaint.repair || {}),
        photos: [...(complaint.repair?.photos || []), ...urls],
        updatedBy: req.user.name,
      },
    })

    await recordAudit({
      actor: req.user,
      action: 'job.repair-photo',
      targetType: 'complaint',
      targetId: complaint.id,
      targetLabel: complaint.reference,
      details: `${urls.length} completion photo(s) uploaded.`,
    })

    res.status(201).json({
      complaint: technicianComplaint(updated),
      message: `${urls.length} photo(s) added to the job.`,
    })
  } catch (error) {
    removeUploadedFiles(files)
    throw error
  }
})

export default router
