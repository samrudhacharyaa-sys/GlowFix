/**
 * Issues a single-use administrator invite code.
 *
 *   bun run admin:invite -- --email admin@city.gov.in --hours 24
 *
 * The code is printed once and never stored in plaintext. Give it to the
 * administrator together with the /admin/register URL.
 */
import { config } from '../config.js'
import { createAdminInvite } from '../services/invites.js'
import { isEmail } from '../utils/validate.js'

const args = process.argv.slice(2)
const flag = (name, fallback) => {
  const index = args.indexOf(`--${name}`)
  return index >= 0 && args[index + 1] && !args[index + 1].startsWith('--') ? args[index + 1] : fallback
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

  console.log('\nAdministrator invite created (single use)')
  console.log('----------------------------------------')
  console.log(`Invite code : ${invite.code}`)
  if (invite.email) console.log(`Bound email : ${invite.email}`)
  else console.log('Bound email : any address')
  console.log(`Expires     : ${new Date(invite.expiresAt).toLocaleString()} (${invite.hours}h)`)
  console.log(`Register at : ${registerUrl}`)
  console.log('\nTreat this code like a password: it creates an administrator account.')
  console.log('It cannot be recovered later. Issue a new one if it is lost.\n')
  process.exit(0)
} catch (error) {
  console.error(`Could not create the invite: ${error.message}`)
  process.exit(1)
}
