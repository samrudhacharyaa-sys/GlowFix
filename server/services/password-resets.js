/**
 * Administrator password resets.
 *
 * A reset request never reveals whether an account exists and never returns the
 * token over HTTP: the token is emailed, stored only as a SHA-256 hash, expires
 * after 30 minutes and can be redeemed once. Redeeming it re-hashes the new
 * password with bcrypt, keeps the account, email and role untouched, bumps the
 * session version (which signs out every existing session) and writes an audit
 * entry. The old password is never read, shown or logged.
 */
import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import { config } from '../config.js'
import { getStore } from '../db/index.js'
import { findUserByEmail, updateUser } from '../repositories/users.js'
import { badRequest } from '../utils/http.js'
import { recordAudit } from './audit.js'
import { sendPasswordResetEmail } from './mail.js'

export const RESET_TOKEN_MINUTES = 30

const STAFF_ROLES = ['admin', 'owner']

const isoNow = () => new Date().toISOString()
const isActive = (user) => (user.status || 'active') !== 'deactivated'
const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex')
const newToken = () => crypto.randomBytes(32).toString('base64url')

const expired = (record) => new Date(record.expiresAt).getTime() <= Date.now()

const INVALID_LINK =
  'That reset link is not valid, has expired or was already used. Request a new one from the Admin Login page.'

let queue = Promise.resolve()
function withLock(task) {
  const run = queue.then(task, task)
  queue = run.catch(() => {})
  return run
}

/** Requests a reset mail. The caller always answers with the same response. */
export async function requestAdminPasswordReset(email) {
  return withLock(async () => {
    const user = await findUserByEmail(email)
    if (!user || !STAFF_ROLES.includes(user.role) || !isActive(user)) {
      return { eligible: false, delivered: false }
    }

    // Only the newest link stays valid: asking again cancels earlier emails.
    const tokens = await getStore().passwordResets.find({ userId: user.id })
    for (const record of tokens) {
      if (!record.usedAt && !expired(record)) {
        await getStore().passwordResets.updateById(record.id, { usedAt: isoNow() })
      }
    }

    const token = newToken()
    await getStore().passwordResets.insert({
      id: crypto.randomUUID(),
      userId: user.id,
      tokenHash: hashToken(token),
      createdAt: isoNow(),
      expiresAt: new Date(Date.now() + RESET_TOKEN_MINUTES * 60 * 1000).toISOString(),
      usedAt: null,
    })

    const base = String(config.publicAppUrl || '').replace(/\/+$/, '')
    const link = `${base}/admin/reset-password?token=${encodeURIComponent(token)}`
    const { delivered } = await sendPasswordResetEmail({
      user,
      resetLink: link,
      expiresInMinutes: RESET_TOKEN_MINUTES,
    })

    await recordAudit({
      actor: { id: 'password-reset', name: 'Password reset request', role: 'system' },
      action: 'password.reset.requested',
      targetType: 'user',
      targetId: user.id,
      targetLabel: user.email,
      details: `Single-use reset link created over email, expires in ${RESET_TOKEN_MINUTES} minutes.`,
    })

    return { eligible: true, delivered }
  })
}

/** Redeems a single-use token and re-hashes the new password with bcrypt. */
export async function resetAdminPassword({ token, password }) {
  return withLock(async () => {
    const record = await getStore().passwordResets.findOne({ tokenHash: hashToken(token) })
    if (!record || record.usedAt || expired(record)) throw badRequest(INVALID_LINK)

    const user = await getStore().users.findById(record.userId)
    if (!user || !STAFF_ROLES.includes(user.role) || !isActive(user)) {
      throw badRequest(INVALID_LINK)
    }

    // Single use: claim the token before the password changes.
    const claimed = await getStore().passwordResets.updateById(record.id, { usedAt: isoNow() })
    if (!claimed) throw badRequest(INVALID_LINK)

    const passwordHash = await bcrypt.hash(password, 12)
    const updated = await updateUser(user.id, {
      passwordHash,
      passwordChangedAt: isoNow(),
      // Every JWT carries the previous version, so all sessions are revoked.
      tokenVersion: (Number(user.tokenVersion) || 0) + 1,
    })

    await recordAudit({
      actor: { id: updated.id, name: updated.name, email: updated.email, role: updated.role },
      action: 'password.reset',
      targetType: 'user',
      targetId: updated.id,
      targetLabel: updated.email,
      details: 'Password reset with a single-use email link. Existing sessions were revoked; the role was not changed.',
    })

    console.log(`[auth] Password reset completed for ${updated.email}. Existing sessions were revoked.`)

    return { message: 'Your password has been updated. Sign in again with the new password.' }
  })
}
