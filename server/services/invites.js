/**
 * One-time administrator invite codes.
 *
 * Administrator accounts can never be created from the public citizen
 * registration endpoint. Instead the Owner issues a single-use invite code
 * through the Owner console (or a server-side CLI), optionally bound to one
 * email address. Only the SHA-256 hash of a code is stored on disk, so a leaked
 * invite file cannot be replayed as a working code, and the plaintext code is
 * returned exactly once to the Owner who generated it.
 */
import crypto from 'node:crypto'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { config } from '../config.js'
import { forbidden, notFound } from '../utils/http.js'

const TOKEN_BYTES = 24
const DEFAULT_TTL_HOURS = 24
const PRUNE_AFTER_DAYS = 30

const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest()
const sha256Hex = (value) => sha256(value).toString('hex')

function sameHash(a, b) {
  const left = Buffer.from(a, 'hex')
  const right = Buffer.from(b, 'hex')
  return left.length === right.length && crypto.timingSafeEqual(left, right)
}

// All invite mutations run through one in-process queue so a read-modify-write
// cannot interleave with another request (or the CLI) in the same process.
let queue = Promise.resolve()
function withLock(task) {
  const run = queue.then(task, task)
  queue = run.catch(() => {})
  return run
}

async function readAll() {
  try {
    const raw = await fsp.readFile(config.adminInviteFile, 'utf8')
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

async function writeAll(rows) {
  await fsp.mkdir(path.dirname(config.adminInviteFile), { recursive: true })
  const tmp = `${config.adminInviteFile}.tmp`
  await fsp.writeFile(tmp, JSON.stringify(rows, null, 2), { encoding: 'utf8', mode: 0o600 })
  await fsp.rename(tmp, config.adminInviteFile)
  // Best effort on POSIX; a no-op on Windows.
  await fsp.chmod(config.adminInviteFile, 0o600).catch(() => {})
}

function prune(rows) {
  const cutoff = Date.now() - PRUNE_AFTER_DAYS * 24 * 60 * 60 * 1000
  return rows.filter((row) => {
    const stamp = row.usedAt || row.revokedAt || row.expiresAt || row.createdAt
    return !stamp || new Date(stamp).getTime() > cutoff
  })
}

export function inviteStatus(invite, now = Date.now()) {
  if (invite.usedAt) return 'used'
  if (invite.revokedAt) return 'revoked'
  if (new Date(invite.expiresAt).getTime() <= now) return 'expired'
  return 'pending'
}

/** Public shape for the Owner console — never includes the code or its hash. */
export function publicInvite(invite) {
  return {
    id: invite.id,
    email: invite.email || '',
    status: inviteStatus(invite),
    createdAt: invite.createdAt,
    expiresAt: invite.expiresAt,
    usedAt: invite.usedAt || null,
    usedBy: invite.usedBy || null,
    revokedAt: invite.revokedAt || null,
    createdBy: invite.createdBy || '',
  }
}

export async function createAdminInvite({ email = '', hours = DEFAULT_TTL_HOURS, createdBy = '' } = {}) {
  const ttl = Number(hours)
  if (!Number.isFinite(ttl) || ttl < 1 || ttl > 168) {
    throw new Error('Invite lifetime must be between 1 and 168 hours.')
  }

  const code = crypto.randomBytes(TOKEN_BYTES).toString('base64url')
  const now = new Date()
  const expiresAt = new Date(now.getTime() + ttl * 60 * 60 * 1000).toISOString()

  const record = {
    id: crypto.randomUUID(),
    codeHash: sha256Hex(code),
    email: String(email || '').trim().toLowerCase(),
    createdAt: now.toISOString(),
    expiresAt,
    usedAt: null,
    usedBy: null,
    revokedAt: null,
    createdBy: String(createdBy || ''),
  }

  await withLock(async () => {
    const rows = prune(await readAll())
    rows.push(record)
    await writeAll(rows)
  })

  // The plaintext code is returned to the caller once and never persisted.
  return { code, invite: publicInvite(record) }
}

// The bootstrap CLI keeps the plaintext of its one invite in a gitignored dev
// file. Drop that file the moment the code is actually used, so no working code
// is left lying around after setup.
async function removeBootstrapFileFor(code) {
  try {
    const raw = await fsp.readFile(config.adminBootstrapFile, 'utf8')
    if (!raw.includes(code)) return
    await fsp.unlink(config.adminBootstrapFile)
    console.log('[admin] Removed the bootstrap invite file now that it has been used.')
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn(`[admin] Could not remove the bootstrap invite file: ${error.message}`)
    }
  }
}

export async function consumeAdminInvite({ code, email }) {
  const submitted = String(code || '').trim()
  if (!submitted) throw forbidden('Enter the administrator invite code.')

  const submittedHash = sha256Hex(submitted)
  const normalizedEmail = String(email || '').trim().toLowerCase()

  return withLock(async () => {
    const rows = await readAll()
    const index = rows.findIndex(
      (row) => Boolean(row.codeHash) && sameHash(row.codeHash, submittedHash),
    )
    if (index < 0) {
      throw forbidden('This invite code is not valid. Ask your GlowFix owner for a new code.')
    }

    const invite = rows[index]
    if (invite.usedAt) {
      throw forbidden('This invite code has already been used. Ask your GlowFix owner for a new code.')
    }
    if (invite.revokedAt) {
      throw forbidden('This invite code was revoked. Ask your GlowFix owner for a new code.')
    }
    if (new Date(invite.expiresAt).getTime() <= Date.now()) {
      throw forbidden('This invite code has expired. Ask your GlowFix owner for a new code.')
    }
    if (invite.email && invite.email !== normalizedEmail) {
      throw forbidden('This invite code was issued for a different email address.')
    }

    rows[index] = { ...invite, usedAt: new Date().toISOString(), usedBy: normalizedEmail }
    await writeAll(prune(rows))
    await removeBootstrapFileFor(submitted)
    return { id: invite.id, email: invite.email, expiresAt: invite.expiresAt }
  })
}

export async function listAdminInvites() {
  const rows = await readAll()
  return rows
    .map(publicInvite)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

export async function revokeAdminInvite(id, { revokedBy = '' } = {}) {
  return withLock(async () => {
    const rows = await readAll()
    const index = rows.findIndex((row) => row.id === id)
    if (index < 0) throw notFound('That invitation could not be found.')

    const invite = rows[index]
    if (invite.usedAt) throw forbidden('This invitation was already used by an administrator.')
    if (invite.revokedAt) return publicInvite(invite)

    rows[index] = { ...invite, revokedAt: new Date().toISOString(), revokedBy: String(revokedBy || '') }
    await writeAll(prune(rows))
    return publicInvite(rows[index])
  })
}
