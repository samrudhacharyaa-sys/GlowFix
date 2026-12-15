/**
 * Backend-only Owner setup and recovery.
 *
 *   bun run owner:setup                        # create the owner (random password)
 *   bun run owner:setup -- --email me@city.gov.in
 *   bun run owner:setup -- --password "…"      # reset the existing owner's password
 *
 * There is exactly one Owner. This command refuses to create a second one, never
 * prints the password, and always writes the credentials to
 * server/data/owner-credentials.txt (mode 0600, gitignored).
 */
import fsp from 'node:fs/promises'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import { config } from '../config.js'
import { initStore } from '../db/index.js'
import { createUser, findUserByEmail, listByRole, updateUser } from '../repositories/users.js'
import { generateStrongPassword } from '../utils/password.js'
import { isEmail } from '../utils/validate.js'

const args = process.argv.slice(2)
const flag = (name, fallback) => {
  const index = args.indexOf(`--${name}`)
  return index >= 0 && args[index + 1] && !args[index + 1].startsWith('--') ? args[index + 1] : fallback
}

const email = String(flag('email', config.owner.email)).trim().toLowerCase()
const name = String(flag('name', config.owner.name)).trim()
const supplied = flag('password', null)
const password = supplied || generateStrongPassword()

if (!isEmail(email)) {
  console.error(`Invalid --email: ${email}`)
  process.exit(1)
}

async function writeCredentials(accountEmail) {
  await fsp.mkdir(path.dirname(config.ownerCredentialsFile), { recursive: true })
  const contents = [
    'GlowFix — Owner account (backend setup)',
    `Generated : ${new Date().toLocaleString()}`,
    `Email     : ${accountEmail}`,
    `Password  : ${password}`,
    '',
    'Sign in at /admin/login (the Owner is routed to the Owner console).',
    'Delete this file after storing the password in a password manager.',
    '',
  ].join('\n')
  await fsp.writeFile(config.ownerCredentialsFile, contents, { encoding: 'utf8', mode: 0o600 })
  await fsp.chmod(config.ownerCredentialsFile, 0o600).catch(() => {})
}

const store = await initStore()

try {
  const owners = await listByRole('owner')
  const passwordHash = await bcrypt.hash(password, 12)

  if (owners.length > 0) {
    const owner = owners[0]
    if (owner.email !== email) {
      console.error(
        `\nAn owner already exists (${owner.email}). GlowFix allows exactly one owner, so ${email} was not created.\n`,
      )
      process.exitCode = 1
    } else {
      await updateUser(owner.id, { passwordHash })
      await writeCredentials(owner.email)
      console.log(`\nOwner password reset for ${owner.email}.`)
      console.log(`Credentials written to ${config.ownerCredentialsFile}\n`)
    }
  } else {
    const existing = await findUserByEmail(email)
    if (existing) {
      console.error(
        `\n${email} already belongs to a ${existing.role} account. Choose an unused OWNER_EMAIL.\n`,
      )
      process.exitCode = 1
    } else {
      const owner = await createUser({
        name,
        email,
        phone: '',
        address: '',
        passwordHash,
        role: 'owner',
        status: 'active',
      })
      await writeCredentials(owner.email)
      console.log(`\nOwner account created: ${owner.email}`)
      console.log(`Credentials written to ${config.ownerCredentialsFile}`)
      console.log('Sign in at /admin/login — the Owner is routed to the Owner console.\n')
    }
  }
} catch (error) {
  console.error(`\nOwner setup failed: ${error.message}\n`)
  process.exitCode = 1
} finally {
  await store.close()
}
