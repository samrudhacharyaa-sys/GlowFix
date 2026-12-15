/**
 * First-administrator bootstrap.
 *
 *   bun run admin:bootstrap
 *   bun run admin:bootstrap -- --email you@city.gov.in --hours 24
 *
 * Run this from the server shell when no administrator exists yet. It issues a
 * normal single-use invitation (same registry the admin page checks) and also
 * writes the plaintext code once to a gitignored file so you can find it later
 * without scrolling back through the terminal.
 *
 * The file is deleted automatically as soon as that code successfully creates
 * an administrator. Nothing in this command is reachable over HTTP, so citizens
 * can never generate invite codes.
 */
import fsp from 'node:fs/promises'
import path from 'node:path'
import { config } from '../config.js'
import { createAdminInvite } from '../services/invites.js'
import { isEmail } from '../utils/validate.js'

const args = process.argv.slice(2)
const flag = (name, fallback) => {
  const index = args.indexOf(`--${name}`)
  return index >= 0 && args[index + 1] && !args[index + 1].startsWith('--') ? args[index + 1] : fallback
}

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to bootstrap in production. Use `bun run admin:create` or an invite from an existing administrator.')
  process.exit(1)
}

const email = String(flag('email', '')).trim().toLowerCase()
const hours = Number(flag('hours', 24))

if (email && !isEmail(email)) {
  console.error(`Invalid --email: ${email}`)
  process.exit(1)
}

try {
  const invite = await createAdminInvite({ email, hours })
  const registerUrl = `${config.publicAppUrl}/admin/register`
  const expiresAt = new Date(invite.expiresAt)

  const contents = [
    'GlowFix — first administrator bootstrap (single use, local development)',
    `Generated : ${new Date().toLocaleString()}`,
    `Expires   : ${expiresAt.toLocaleString()}`,
    `Bound to  : ${invite.email || 'any address'}`,
    `Register  : ${registerUrl}`,
    '',
    `Invite code: ${invite.code}`,
    '',
    'Treat this like a password. It is deleted automatically once the account is',
    'registered, and it stops working after the expiry above or the first use.',
    '',
  ].join('\n')

  await fsp.mkdir(path.dirname(config.adminBootstrapFile), { recursive: true })
  await fsp.writeFile(config.adminBootstrapFile, contents, { encoding: 'utf8', mode: 0o600 })
  await fsp.chmod(config.adminBootstrapFile, 0o600).catch(() => {})

  console.log('\nFirst-administrator bootstrap code (single use)')
  console.log('---------------------------------------------')
  console.log(`Invite code : ${invite.code}`)
  console.log(`Bound email : ${invite.email || 'any address'}`)
  console.log(`Expires     : ${expiresAt.toLocaleString()} (${invite.hours}h)`)
  console.log(`Saved to    : ${config.adminBootstrapFile}`)
  console.log(`Register at : ${registerUrl}`)
  console.log('\nOnly the SHA-256 hash of the code is stored. The file above is gitignored')
  console.log('and is removed once an administrator registers with this code.\n')
  process.exit(0)
} catch (error) {
  console.error(`Could not create the bootstrap code: ${error.message}`)
  process.exit(1)
}
