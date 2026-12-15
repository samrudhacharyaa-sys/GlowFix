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

let bootstrapping = null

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
