/**
 * Municipal control room API (/api/admin/*).
 *
 * Every route requires a signed-in administrator or the Owner; the role check
 * runs on the server, so a citizen token gets HTTP 403 even when the page is
 * opened directly. Every mutation is written to the audit trail, and the full
 * record (review, assignment, repair, internal notes) is only returned from
 * here — the citizen serializers never expose it.
 */
import { Router } from 'express'
import { loadUser, requireAuth, requireRole } from '../middleware/auth.js'
import { removeUploadByUrl, removeUploadedFiles, uploadPhotos } from '../middleware/upload.js'
import {
  deleteComplaint,
  findComplaintById,
  listAll,
  report,
  statsGlobal,
  updateComplaint,
} from '../repositories/complaints.js'
import {
  countCrewsByWard,
  countPolesByWard,
  createCrew,
  createPole,
  createWard,
  deleteCrew,
  deletePole,
  deleteWard,
  findCrew,
  findPole,
  findPoleByCode,
  findWard,
  listCrews,
  listPoles,
  listWards,
  updateCrew,
  updatePole,
  updateWard,
} from '../repositories/directory.js'
import { listAudit, listAuditForTarget, recordAudit } from '../services/audit.js'
import {
  createTechnicianAccount,
  listTechnicians,
  removeTechnician,
  setTechnicianStatus,
} from '../services/technicians.js'
import { adminComplaint, adminComplaintSummary } from '../utils/serialize.js'
import { HttpError, badRequest, conflict, notFound } from '../utils/http.js'
import {
  validateAssignment,
  validateCrew,
  validateInternalNote,
  validatePole,
  validateProgress,
  validateRepair,
  validateReview,
  validateStatusUpdate,
  validateTechnician,
  validateWard,
} from '../utils/validate.js'

const router = Router()

// Citizens (and anonymous callers) are rejected here, before any handler runs.
router.use(requireAuth, loadUser, requireRole('admin', 'owner'))

const validate = (result, message = 'Please fix the highlighted fields.') => {
  if (Object.keys(result.errors).length) throw new HttpError(400, message, result.errors)
  return result.values
}

const requireComplaint = async (id) => {
  const complaint = await findComplaintById(id)
  if (!complaint) throw notFound('That complaint could not be found.')
  return complaint
}

const actorRole = (user) => (user.role === 'owner' ? 'owner' : 'admin')

const REVIEW_LABELS = {
  verified: 'Verified',
  rejected: 'Rejected',
  duplicate: 'Marked as duplicate',
}

/* ------------------------------------------------------------------ stats */

router.get('/stats', async (req, res) => {
  const stats = await statsGlobal()
  res.json({ ...stats, recent: stats.recent.map(adminComplaintSummary) })
})

/* ------------------------------------------------------------- complaints */

router.get('/complaints', async (req, res) => {
  const result = await listAll({
    status: req.query.status,
    category: req.query.category,
    q: req.query.q,
    ward: req.query.ward,
    priority: req.query.priority,
    review: req.query.review,
    street: req.query.street,
    from: req.query.from,
    to: req.query.to,
    crewId: req.query.crewId,
    technicianId: req.query.technicianId,
    page: Number(req.query.page) || 1,
    limit: Math.min(Number(req.query.limit) || 10, 200),
  })

  res.json({ ...result, items: result.items.map(adminComplaintSummary) })
})

router.get('/complaints/:id', async (req, res) => {
  const complaint = await requireComplaint(req.params.id)
  res.json({
    complaint: adminComplaint(complaint),
    audit: await listAuditForTarget('complaint', complaint.id),
    crews: await listCrews(),
    technicians: await listTechnicians(),
    wards: await listWards(),
  })
})

router.patch('/complaints/:id/review', async (req, res) => {
  const complaint = await requireComplaint(req.params.id)
  const values = validate(validateReview(req.body))
  const timestamp = new Date().toISOString()
  const label = REVIEW_LABELS[values.decision]

  const updated = await updateComplaint(complaint.id, {
    review: {
      status: values.decision,
      reason: values.reason,
      by: req.user.name,
      at: timestamp,
    },
    statusHistory: [
      ...(complaint.statusHistory || []),
      {
        status: complaint.status,
        note: values.reason ? `${label}: ${values.reason}` : label,
        changedBy: req.user.name,
        changedByRole: 'admin',
        at: timestamp,
      },
    ],
  })

  await recordAudit({
    actor: req.user,
    action: `complaint.${values.decision}`,
    targetType: 'complaint',
    targetId: complaint.id,
    targetLabel: complaint.reference,
    details: values.reason || label,
  })

  res.json({
    complaint: adminComplaint(updated),
    message: `${complaint.reference} ${label.toLowerCase()}.`,
  })
})

router.patch('/complaints/:id/assignment', async (req, res) => {
  const complaint = await requireComplaint(req.params.id)
  const values = validate(validateAssignment(req.body))

  const crew = values.crewId ? await findCrew(values.crewId) : null
  if (values.crewId && !crew) {
    throw badRequest('That crew could not be found.', { crewId: 'Choose a crew from the list.' })
  }

  const technician = values.technicianId ? await findTechnician(values.technicianId) : null
  if (values.technicianId && !technician) {
    throw badRequest('That technician could not be found.', {
      technicianId: 'Choose an active technician from the list.',
    })
  }

  const timestamp = new Date().toISOString()
  const priority = values.priority || complaint.priority || 'Medium'
  const targetRepairDate = values.targetRepairDate || complaint.targetRepairDate || null
  const hasAssignment = Boolean(crew || technician)
  const movedToProgress = complaint.status === 'Pending' && hasAssignment
  const label = [crew?.name, technician?.name].filter(Boolean).join(' · ')

  const updated = await updateComplaint(complaint.id, {
    priority,
    targetRepairDate,
    assignment: {
      crewId: crew?.id || '',
      crewName: crew?.name || '',
      technicianId: technician?.id || '',
      technicianName: technician?.name || '',
      assignedBy: req.user.name,
      at: timestamp,
    },
    ...(movedToProgress ? { status: 'In Progress' } : {}),
    statusHistory: [
      ...(complaint.statusHistory || []),
      {
        status: movedToProgress ? 'In Progress' : complaint.status,
        note:
          values.note ||
          `Assigned to ${label || 'the ward team'} — ${priority} priority${
            targetRepairDate ? `, target ${targetRepairDate}` : ''
          }.`,
        changedBy: req.user.name,
        changedByRole: 'admin',
        at: timestamp,
      },
    ],
  })

  await recordAudit({
    actor: req.user,
    action: 'complaint.assignment',
    targetType: 'complaint',
    targetId: complaint.id,
    targetLabel: complaint.reference,
    details: `${label || 'No crew'} · ${priority} priority${
      targetRepairDate ? ` · target ${targetRepairDate}` : ''
    }`,
  })

  res.json({ complaint: adminComplaint(updated), message: 'Assignment updated.' })
})

router.patch('/complaints/:id/progress', async (req, res) => {
  const complaint = await requireComplaint(req.params.id)
  const values = validate(validateProgress(req.body))
  const timestamp = new Date().toISOString()

  const progress = Math.round(values.progress)
  const nextStatus =
    values.status ||
    (progress >= 100
      ? 'Resolved'
      : complaint.status === 'Pending'
        ? 'In Progress'
        : complaint.status)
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
        note: values.note || `Repair progress updated to ${progress}%.`,
        changedBy: req.user.name,
        changedByRole: 'admin',
        at: timestamp,
      },
    ],
  })

  await recordAudit({
    actor: req.user,
    action: 'complaint.progress',
    targetType: 'complaint',
    targetId: complaint.id,
    targetLabel: complaint.reference,
    details: `Progress ${progress}%${resolved ? ' — resolved' : ''}`,
  })

  res.json({ complaint: adminComplaint(updated), message: 'Repair progress updated.' })
})

router.patch('/complaints/:id/repair', async (req, res) => {
  const complaint = await requireComplaint(req.params.id)
  const values = validate(validateRepair(req.body))

  const updated = await updateComplaint(complaint.id, {
    repair: {
      ...(complaint.repair || {}),
      cost: values.cost,
      partsUsed: values.partsUsed,
      notes: values.notes,
      updatedBy: req.user.name,
    },
  })

  await recordAudit({
    actor: req.user,
    action: 'complaint.repair-record',
    targetType: 'complaint',
    targetId: complaint.id,
    targetLabel: complaint.reference,
    details: [
      values.cost !== null ? `cost ₹${values.cost}` : '',
      values.partsUsed ? `parts: ${values.partsUsed}` : '',
      values.notes,
    ]
      .filter(Boolean)
      .join(' · '),
  })

  res.json({ complaint: adminComplaint(updated), message: 'Repair record saved.' })
})

router.post('/complaints/:id/photos', uploadPhotos, async (req, res) => {
  const files = req.files || []

  try {
    const complaint = await requireComplaint(req.params.id)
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
      action: 'complaint.repair-photo',
      targetType: 'complaint',
      targetId: complaint.id,
      targetLabel: complaint.reference,
      details: `${urls.length} completion photo(s) uploaded.`,
    })

    res.status(201).json({
      complaint: adminComplaint(updated),
      message: `${urls.length} completion photo(s) added.`,
    })
  } catch (error) {
    removeUploadedFiles(files)
    throw error
  }
})

router.post('/complaints/:id/notes', async (req, res) => {
  const complaint = await requireComplaint(req.params.id)
  const values = validate(validateInternalNote(req.body))
  const timestamp = new Date().toISOString()

  const updated = await updateComplaint(complaint.id, {
    internalNotes: [
      ...(complaint.internalNotes || []),
      {
        note: values.note,
        by: req.user.name,
        role: actorRole(req.user),
        at: timestamp,
      },
    ],
  })

  await recordAudit({
    actor: req.user,
    action: 'complaint.internal-note',
    targetType: 'complaint',
    targetId: complaint.id,
    targetLabel: complaint.reference,
    details: values.note,
  })

  res.status(201).json({ complaint: adminComplaint(updated), message: 'Internal note added.' })
})

router.patch('/complaints/:id/status', async (req, res) => {
  const complaint = await requireComplaint(req.params.id)
  const values = validate(validateStatusUpdate(req.body))

  const timestamp = new Date().toISOString()
  const statusChanged = complaint.status !== values.status
  const resolved = values.status === 'Resolved'

  const updated = await updateComplaint(complaint.id, {
    status: values.status,
    adminNote: values.note || complaint.adminNote || '',
    resolvedAt: resolved ? complaint.resolvedAt || timestamp : null,
    repair: resolved
      ? {
          ...(complaint.repair || {}),
          progress: 100,
          completedAt: complaint.repair?.completedAt || timestamp,
          updatedBy: req.user.name,
        }
      : complaint.repair,
    statusHistory: [
      ...(complaint.statusHistory || []),
      {
        status: values.status,
        note:
          values.note ||
          (statusChanged ? `Status moved to ${values.status}.` : 'Complaint details updated.'),
        changedBy: req.user.name,
        changedByRole: 'admin',
        at: timestamp,
      },
    ],
  })

  await recordAudit({
    actor: req.user,
    action: 'complaint.status',
    targetType: 'complaint',
    targetId: complaint.id,
    targetLabel: complaint.reference,
    details: `${complaint.status} → ${values.status}${values.note ? ` — ${values.note}` : ''}`,
  })

  res.json({
    complaint: adminComplaint(updated),
    message: `Complaint ${complaint.reference} updated to ${values.status}.`,
  })
})

router.delete('/complaints/:id', async (req, res) => {
  const complaint = await requireComplaint(req.params.id)

  await recordAudit({
    actor: req.user,
    action: 'complaint.deleted',
    targetType: 'complaint',
    targetId: complaint.id,
    targetLabel: complaint.reference,
    details: `Report deleted (${complaint.status}).`,
  })

  await deleteComplaint(complaint.id)
  for (const photo of complaint.photos || []) removeUploadByUrl(photo)
  for (const photo of complaint.repair?.photos || []) removeUploadByUrl(photo)

  res.json({ message: `Complaint ${complaint.reference} was removed.` })
})

/* ------------------------------------------------------------------ wards */

router.get('/wards', async (req, res) => {
  res.json({ wards: await listWards() })
})

router.post('/wards', async (req, res) => {
  const values = validate(validateWard(req.body))
  const ward = await createWard(values)
  await recordAudit({
    actor: req.user,
    action: 'ward.created',
    targetType: 'ward',
    targetId: ward.id,
    targetLabel: ward.name,
    details: `Zone ${ward.zone || '—'}`,
  })
  res.status(201).json({ ward, wards: await listWards(), message: 'Ward added.' })
})

router.patch('/wards/:id', async (req, res) => {
  const ward = await findWard(req.params.id)
  if (!ward) throw notFound('That ward could not be found.')

  const values = validate(validateWard({ ...ward, ...req.body }))
  const updated = await updateWard(ward.id, values)

  await recordAudit({
    actor: req.user,
    action: 'ward.updated',
    targetType: 'ward',
    targetId: ward.id,
    targetLabel: updated.name,
    details: 'Ward details edited.',
  })

  res.json({ ward: updated, wards: await listWards(), message: 'Ward updated.' })
})

router.delete('/wards/:id', async (req, res) => {
  const ward = await findWard(req.params.id)
  if (!ward) throw notFound('That ward could not be found.')

  const poles = await countPolesByWard(ward.name)
  const crews = await countCrewsByWard(ward.name)
  if (poles || crews) {
    throw conflict(
      `This ward still has ${poles} pole(s) and ${crews} crew(s). Move them before deleting it.`,
    )
  }

  await deleteWard(ward.id)
  await recordAudit({
    actor: req.user,
    action: 'ward.deleted',
    targetType: 'ward',
    targetId: ward.id,
    targetLabel: ward.name,
    details: 'Ward removed.',
  })

  res.json({ wards: await listWards(), message: `Ward ${ward.name} was removed.` })
})

/* ------------------------------------------------------------------ crews */

router.get('/crews', async (req, res) => {
  res.json({
    crews: await listCrews({
      ward: req.query.ward || '',
      status: req.query.status || '',
      q: req.query.q || '',
    }),
  })
})

router.post('/crews', async (req, res) => {
  const values = validate(validateCrew(req.body))
  await requireWardName(values.ward)

  const crew = await createCrew(values)
  await recordAudit({
    actor: req.user,
    action: 'crew.created',
    targetType: 'crew',
    targetId: crew.id,
    targetLabel: crew.name,
    details: `${crew.ward} · ${crew.members} member(s) · ${crew.status}`,
  })

  res.status(201).json({ crew, crews: await listCrews(), message: 'Crew added.' })
})

router.patch('/crews/:id', async (req, res) => {
  const crew = await findCrew(req.params.id)
  if (!crew) throw notFound('That crew could not be found.')

  const values = validate(validateCrew({ ...crew, ...req.body }))
  await requireWardName(values.ward)

  const updated = await updateCrew(crew.id, values)
  await recordAudit({
    actor: req.user,
    action: 'crew.updated',
    targetType: 'crew',
    targetId: crew.id,
    targetLabel: updated.name,
    details: `${updated.ward} · ${updated.status}`,
  })

  res.json({ crew: updated, crews: await listCrews(), message: 'Crew updated.' })
})

router.delete('/crews/:id', async (req, res) => {
  const crew = await findCrew(req.params.id)
  if (!crew) throw notFound('That crew could not be found.')

  await deleteCrew(crew.id)
  await recordAudit({
    actor: req.user,
    action: 'crew.deleted',
    targetType: 'crew',
    targetId: crew.id,
    targetLabel: crew.name,
    details: `${crew.ward} crew removed.`,
  })

  res.json({ crews: await listCrews(), message: `Crew ${crew.name} was removed.` })
})

/* ------------------------------------------------------------------ poles */

router.get('/poles', async (req, res) => {
  res.json({
    poles: await listPoles({
      ward: req.query.ward || '',
      status: req.query.status || '',
      q: req.query.q || '',
    }),
  })
})

router.post('/poles', async (req, res) => {
  const values = validate(validatePole(req.body))
  await requireWardName(values.ward)
  await requireUniquePoleCode(values.code)

  const pole = await createPole(values)
  await recordAudit({
    actor: req.user,
    action: 'pole.created',
    targetType: 'pole',
    targetId: pole.id,
    targetLabel: pole.code,
    details: `${pole.ward} · ${pole.street || pole.address || 'no street'}`,
  })

  res.status(201).json({ pole, poles: await listPoles(), message: 'Pole added.' })
})

router.patch('/poles/:id', async (req, res) => {
  const pole = await findPole(req.params.id)
  if (!pole) throw notFound('That pole could not be found.')

  const values = validate(validatePole({ ...pole, ...req.body }))
  await requireWardName(values.ward)
  if (values.code !== pole.code) await requireUniquePoleCode(values.code)

  const updated = await updatePole(pole.id, values)
  await recordAudit({
    actor: req.user,
    action: 'pole.updated',
    targetType: 'pole',
    targetId: pole.id,
    targetLabel: updated.code,
    details: `${updated.ward} · ${updated.status}`,
  })

  res.json({ pole: updated, poles: await listPoles(), message: 'Pole updated.' })
})

router.delete('/poles/:id', async (req, res) => {
  const pole = await findPole(req.params.id)
  if (!pole) throw notFound('That pole could not be found.')

  await deletePole(pole.id)
  await recordAudit({
    actor: req.user,
    action: 'pole.deleted',
    targetType: 'pole',
    targetId: pole.id,
    targetLabel: pole.code,
    details: `${pole.ward} pole removed.`,
  })

  res.json({ poles: await listPoles(), message: `Pole ${pole.code} was removed.` })
})

async function requireWardName(name) {
  const wards = await listWards()
  const match = wards.find((ward) => ward.name === name)
  if (!match) {
    throw badRequest('That ward is not in the directory. Add the ward first.', {
      ward: 'Choose a ward from the directory.',
    })
  }
  return match
}

async function requireUniquePoleCode(code) {
  const existing = await findPoleByCode(code)
  if (existing) {
    throw conflict(`Pole ${code} is already in the directory.`, {
      code: 'This pole number is already registered.',
    })
  }
}

/* ------------------------------------------------------------ technicians */

router.get('/technicians', async (req, res) => {
  res.json({ technicians: await listTechnicians() })
})

router.post('/technicians', async (req, res) => {
  const values = validate(validateTechnician(req.body))
  const technician = await createTechnicianAccount(values)

  await recordAudit({
    actor: req.user,
    action: 'technician.created',
    targetType: 'technician',
    targetId: technician.id,
    targetLabel: technician.email,
    details: `${technician.name} can now sign in to the field console.`,
  })

  res.status(201).json({
    technician,
    technicians: await listTechnicians(),
    message: `Technician account created for ${technician.name}.`,
  })
})

router.patch('/technicians/:id', async (req, res) => {
  const status = String(req.body?.status || '')
  if (!['active', 'deactivated'].includes(status)) {
    throw badRequest('Choose a valid technician status.')
  }

  const technician = await setTechnicianStatus(req.params.id, status)
  await recordAudit({
    actor: req.user,
    action: status === 'active' ? 'technician.activated' : 'technician.deactivated',
    targetType: 'technician',
    targetId: technician.id,
    targetLabel: technician.email,
    details: `${technician.name} ${status}.`,
  })

  res.json({
    technician,
    technicians: await listTechnicians(),
    message: status === 'active' ? 'Technician reactivated.' : 'Technician deactivated.',
  })
})

router.delete('/technicians/:id', async (req, res) => {
  const technician = await removeTechnician(req.params.id)
  await recordAudit({
    actor: req.user,
    action: 'technician.deleted',
    targetType: 'technician',
    targetId: technician.id,
    targetLabel: technician.email,
    details: `${technician.name} removed.`,
  })

  res.json({
    technicians: await listTechnicians(),
    message: `Technician ${technician.name} was removed.`,
  })
})

/* ----------------------------------------------------- analytics & audit */

router.get('/analytics', async (req, res) => {
  res.json(await report({ from: req.query.from || '', to: req.query.to || '' }))
})

router.get('/audit', async (req, res) => {
  res.json(
    await listAudit({
      page: Number(req.query.page) || 1,
      limit: Math.min(Number(req.query.limit) || 20, 100),
      q: req.query.q || '',
      action: req.query.action || '',
      from: req.query.from || '',
      to: req.query.to || '',
      targetId: req.query.targetId || '',
    }),
  )
})

export default router
