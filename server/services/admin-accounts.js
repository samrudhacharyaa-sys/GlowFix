/**
 * Administrator account registry with a hard cap on active admins.
 *
 * The Owner issues a single-use invitation, the admin registers with it, and
 * every registration is serialised through one in-process queue so that two
 * simultaneous sign-ups can never both pass the "fewer than N active admins"
 * check. Deactivated admins stop counting toward the limit but keep their
 * account, so the Owner can reactivate them or invite a replacement.
 */
import bcrypt from 'bcryptjs'
import { config } from '../config.js'
import {
  createUser,
  deleteUser,
  findUserByEmail,
  findUserById,
  listByRole,
  updateUser,
} from '../repositories/users.js'
import { consumeAdminInvite } from './invites.js'
import { conflict, forbidden, notFound } from '../utils/http.js'

export const MAX_ACTIVE_ADMINS = config.maxActiveAdmins

const isActive = (admin) => (admin.status || 'active') !== 'deactivated'

let queue = Promise.resolve()
function withLock(task) {
  const run = queue.then(task, task)
  queue = run.catch(() => {})
  return run
}

export function publicAdmin(user) {
  if (!user) return null
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status || 'active',
    createdAt: user.createdAt,
    deactivatedAt: user.deactivatedAt || null,
  }
}

export async function listAdmins() {
  const admins = await listByRole('admin')
  return admins
    .map(publicAdmin)
    .sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime())
}

export async function activeAdminCount() {
  const admins = await listAdmins()
  return admins.filter((admin) => admin.status !== 'deactivated').length
}

/** The single Owner (Super Admin) always holds one of the administrator seats. */
async function activeOwnerCount() {
  const owners = await listByRole('owner')
  return Math.max(owners.length, 1)
}

/** Administrators plus the Super Admin: the number the seat limit covers. */
async function seatsInUse() {
  return (await activeAdminCount()) + (await activeOwnerCount())
}

export async function adminCapacity() {
  const active = await activeAdminCount()
  const ownerSeats = await activeOwnerCount()
  const used = active + ownerSeats
  return {
    active,
    ownerSeats,
    used,
    limit: MAX_ACTIVE_ADMINS,
    remaining: Math.max(MAX_ACTIVE_ADMINS - used, 0),
  }
}

/**
 * Creates an administrator from a single-use invitation, then enforces the cap.
 * The limit is checked before the invitation is consumed, so a rejected
 * registration does not burn the Owner's code.
 */
export async function registerAdminWithInvite({ name, email, password, inviteCode }) {
  return withLock(async () => {
    const normalizedEmail = String(email || '').trim().toLowerCase()

    const existing = await findUserByEmail(normalizedEmail)
    if (existing) {
      throw conflict('An account with this email already exists.', {
        email: 'This email is already registered. Sign in instead.',
      })
    }

    if ((await seatsInUse()) >= MAX_ACTIVE_ADMINS) {
      throw conflict(
        `All ${MAX_ACTIVE_ADMINS} administrator seats (including the Super Admin) are in use. Ask the GlowFix owner to deactivate an administrator or raise the limit.`,
      )
    }

    // Throws 403 unless the invite is valid, unexpired, unrevoked and unused.
    await consumeAdminInvite({ code: inviteCode, email: normalizedEmail })

    // Re-check immediately before the insert: the queue makes this serialised
    // with every other registration in this process.
    if ((await seatsInUse()) >= MAX_ACTIVE_ADMINS) {
      throw conflict(
        `All ${MAX_ACTIVE_ADMINS} administrator seats (including the Super Admin) are in use. Ask the GlowFix owner to invite you again later.`,
      )
    }

    const passwordHash = await bcrypt.hash(password, 12)
    return createUser({
      name,
      email: normalizedEmail,
      phone: '',
      address: '',
      passwordHash,
      role: 'admin',
      status: 'active',
    })
  })
}

async function requireAdminAccount(id) {
  const user = await findUserById(id)
  if (!user || user.role !== 'admin') throw notFound('That administrator account could not be found.')
  return user
}

export async function setAdminStatus(id, status, actor = null) {
  if (!['active', 'deactivated'].includes(status)) {
    throw forbidden('Choose a valid administrator status.')
  }

  return withLock(async () => {
    const admin = await requireAdminAccount(id)

    if (status === 'active' && !isActive(admin)) {
      // The Owner account is never an administrator row, so it can never be
      // deactivated, demoted or removed through this service.
      if ((await seatsInUse()) >= MAX_ACTIVE_ADMINS) {
        throw conflict(
          `All ${MAX_ACTIVE_ADMINS} administrator seats (including the Super Admin) are in use. Deactivate another administrator first.`,
        )
      }
    }

    const updated = await updateUser(admin.id, {
      status,
      deactivatedAt: status === 'deactivated' ? new Date().toISOString() : null,
      deactivatedBy: status === 'deactivated' ? actor?.email || '' : '',
    })
    return publicAdmin(updated)
  })
}

export async function removeAdmin(id) {
  return withLock(async () => {
    const admin = await requireAdminAccount(id)
    await deleteUser(admin.id)
    return publicAdmin(admin)
  })
}
