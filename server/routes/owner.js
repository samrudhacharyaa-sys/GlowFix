/**
 * Owner-only console API.
 *
 * Every route here is gated by requireRole('owner'), so an administrator or
 * citizen session is rejected by the backend even if the page is called
 * directly. Invitation codes exist in plaintext only in the response to the
 * generation request; the store keeps SHA-256 hashes.
 */
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { loadUser, requireAuth, requireRole } from '../middleware/auth.js'
import {
  adminCapacity,
  listAdmins,
  removeAdmin,
  setAdminStatus,
} from '../services/admin-accounts.js'
import { createAdminInvite, listAdminInvites, revokeAdminInvite } from '../services/invites.js'
import { recordAudit } from '../services/audit.js'
import { publicUser } from '../utils/serialize.js'
import { isEmail } from '../utils/validate.js'
import { HttpError } from '../utils/http.js'

const router = Router()

router.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 240,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many owner console requests. Please wait a moment.' },
  }),
)

router.use(requireAuth, loadUser, requireRole('owner'))

const inviteLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many invitation codes generated. Please try again later.' },
})

router.get('/overview', async (req, res) => {
  res.json({
    owner: publicUser(req.user),
    capacity: await adminCapacity(),
    admins: await listAdmins(),
  })
})

router.get('/admins', async (req, res) => {
  res.json({ admins: await listAdmins(), capacity: await adminCapacity() })
})

router.get('/invites', async (req, res) => {
  res.json({ invites: await listAdminInvites(), capacity: await adminCapacity() })
})

router.post('/invites', inviteLimiter, async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase()
  const hours = Number(req.body?.hours ?? 24)

  const errors = {}
  if (email && !isEmail(email)) errors.email = 'Enter a valid email address, or leave it blank.'
  if (!Number.isInteger(hours) || hours < 1 || hours > 168) {
    errors.hours = 'Choose an expiry between 1 hour and 7 days.'
  }
  if (Object.keys(errors).length) {
    throw new HttpError(400, 'Please fix the highlighted fields.', errors)
  }

  const { code, invite } = await createAdminInvite({
    email,
    hours,
    createdBy: req.user.email,
  })

  console.log(`[owner] Administrator invitation created by ${req.user.email} (expires ${invite.expiresAt}).`)
  await recordAudit({
    actor: req.user,
    action: 'invite.created',
    targetType: 'invite',
    targetId: invite.id,
    targetLabel: invite.email || 'any email address',
    details: `Single-use administrator invitation, expires ${invite.expiresAt}.`,
  })

  res.status(201).json({
    code,
    invite,
    capacity: await adminCapacity(),
    message: 'Invitation created. Share the code once — it will not be shown again.',
  })
})

router.post('/invites/:id/revoke', async (req, res) => {
  const invite = await revokeAdminInvite(req.params.id, { revokedBy: req.user.email })
  console.log(`[owner] Invitation ${invite.id} revoked by ${req.user.email}.`)
  await recordAudit({
    actor: req.user,
    action: 'invite.revoked',
    targetType: 'invite',
    targetId: invite.id,
    targetLabel: invite.email || 'any email address',
    details: 'Unused administrator invitation revoked.',
  })
  res.json({ invite, message: 'Invitation revoked.' })
})

router.patch('/admins/:id', async (req, res) => {
  const status = String(req.body?.status || '')
  const admin = await setAdminStatus(req.params.id, status, req.user)
  console.log(`[owner] Administrator ${admin.email} set to ${admin.status} by ${req.user.email}.`)
  await recordAudit({
    actor: req.user,
    action: admin.status === 'deactivated' ? 'admin.deactivated' : 'admin.reactivated',
    targetType: 'user',
    targetId: admin.id,
    targetLabel: admin.email,
    details: admin.status === 'deactivated' ? 'Administrator deactivated.' : 'Administrator reactivated.',
  })
  res.json({
    admin,
    capacity: await adminCapacity(),
    message: status === 'deactivated' ? 'Administrator deactivated.' : 'Administrator reactivated.',
  })
})

router.delete('/admins/:id', async (req, res) => {
  const admin = await removeAdmin(req.params.id)
  console.log(`[owner] Administrator ${admin.email} removed by ${req.user.email}.`)
  await recordAudit({
    actor: req.user,
    action: 'admin.removed',
    targetType: 'user',
    targetId: admin.id,
    targetLabel: admin.email,
    details: 'Administrator account removed by the Super Admin.',
  })
  res.json({ admin, capacity: await adminCapacity(), message: 'Administrator removed.' })
})

export default router
