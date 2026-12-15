/**
 * Backend-only Owner bootstrap.
 *
 * There is exactly one Owner account in GlowFix. It is never created through
 * HTTP: on first boot the server looks for an existing owner and, when there is
 * none, creates it from `OWNER_EMAIL`/`OWNER_PASSWORD`. If no password is
 * configured a strong random one is generated and written once to
 * `server/data/owner-credentials.txt` (mode 0600, gitignored) — the password is
 * never logged.
 */
import fsp from 'node:fs/promises'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import { config } from '../config.js'
import { createUser, findUserByEmail, listByRole } from '../repositories/users.js'
import { generateStrongPassword } from '../utils/password.js'
import { conflict, forbidden } from '../utils/http.js'

let bootstrapping = null

// Web first-time Owner setup runs through one in-process lock so two
// simultaneous requests can never both see "no owner" and create two owners.
let setupQueue = Promise.resolve()
function withSetupLock(task) {
  const run = setupQueue.then(task, task)
  setupQueue = run.catch(() => {})
  return run
}

export async function ownerExists() {
  const owners = await listByRole('owner')
  return owners.length > 0
}

/**
 * Creates the single Owner from the first-time setup page. Refuses when an
 * owner already exists, so public setup is permanently closed after the first
 * Owner is created.
 */
export async function setupOwner({ name, email, password }) {
  return withSetupLock(async () => {
    const owners = await listByRole('owner')
    if (owners.length > 0) {
      throw forbidden(
        'Owner setup is closed because an Owner account already exists. Sign in at /admin/login instead.',
      )
    }

    const normalizedEmail = String(email || '').trim().toLowerCase()
    const existing = await findUserByEmail(normalizedEmail)
    if (existing) {
      throw conflict('An account with this email already exists. Use a different email address.', {
        email: 'This email is already registered. Use another email or sign in instead.',
      })
    }

    const passwordHash = await bcrypt.hash(password, 12)
    const owner = await createUser({
      name: String(name || '').trim(),
      email: normalizedEmail,
      phone: '',
      address: '',
      passwordHash,
      role: 'owner',
      status: 'active',
    })

    const after = await listByRole('owner')
    if (after.length > 1) {
      console.error('[owner] More than one owner was detected after setup. Review the database.')
    }

    return owner
  })
}

async function writeCredentialsFile({ email, password }) {
  await fsp.mkdir(path.dirname(config.ownerCredentialsFile), { recursive: true })
  const contents = [
    'GlowFix — Owner account (backend bootstrap)',
    `Generated : ${new Date().toLocaleString()}`,
    `Email     : ${email}`,
    `Password  : ${password}`,
    '',
    'Sign in at /admin/login (the Owner is routed to the Owner console).',
    'Delete this file after storing the password in a password manager.',
    'Set OWNER_PASSWORD in the environment to choose the password yourself.',
    '',
  ].join('\n')
  await fsp.writeFile(config.ownerCredentialsFile, contents, { encoding: 'utf8', mode: 0o600 })
  await fsp.chmod(config.ownerCredentialsFile, 0o600).catch(() => {})
}

/**
 * Ensures exactly one owner exists. Safe to call on every boot: it only acts
 * when no account currently has the owner role.
 */
export async function ensureOwner() {
  if (bootstrapping) return bootstrapping

  bootstrapping = (async () => {
    const owners = await listByRole('owner')
    if (owners.length > 0) {
      if (owners.length > 1) {
        console.warn(
          `[owner] Found ${owners.length} owner accounts. Only ${owners[0].email} should have the owner role — review the database.`,
        )
      }
      return { created: false, email: owners[0].email }
    }

    // Automatic boot creation only runs when OWNER_EMAIL and OWNER_PASSWORD
    // are both set in the environment. Otherwise the first Owner is created
    // once from the web setup page (/admin/setup), and no default account or
    // hardcoded password is ever created in production.
    if (!process.env.OWNER_EMAIL || !process.env.OWNER_PASSWORD) {
      console.log('[owner] No Owner account yet. Complete first-time setup at /admin/setup.')
      return { created: false, email: null, setupRequired: true }
    }

    const email = config.owner.email
    const existing = await findUserByEmail(email)
    if (existing) {
      console.warn(
        `[owner] No owner exists and ${email} already belongs to a ${existing.role} account. ` +
          'Set OWNER_EMAIL to an unused address (or run `bun run owner:setup`) to create the owner.',
      )
      return { created: false, email: null, conflict: true }
    }

    const password = config.owner.password || generateStrongPassword()
    const passwordHash = await bcrypt.hash(password, 12)
    const owner = await createUser({
      name: config.owner.name,
      email,
      phone: '',
      address: '',
      passwordHash,
      role: 'owner',
      status: 'active',
    })

    // Re-check: exactly one owner may exist.
    const after = await listByRole('owner')
    if (after.length > 1) {
      console.error('[owner] More than one owner was detected after bootstrap. Review the database.')
    }

    if (!config.owner.password) {
      await writeCredentialsFile({ email: owner.email, password })
      console.log(`[owner] Owner account created. Credentials written to ${config.ownerCredentialsFile}`)
    } else {
      console.log('[owner] Owner account created from OWNER_PASSWORD.')
    }

    return { created: true, email: owner.email }
  })()

  try {
    return await bootstrapping
  } finally {
    bootstrapping = null
  }
}
