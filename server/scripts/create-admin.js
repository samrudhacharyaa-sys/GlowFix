/**
 * Creates an administrator account directly, for the very first admin or for
 * recovery when nobody can sign in. Prefer the invite flow for later admins.
 *
 *   bun run admin:create -- --name "Asha Rao" --email asha@city.gov.in
 *   bun run admin:create -- --name "Asha Rao" --email asha@city.gov.in --password "…"
 *
 * When --password is omitted a strong random password is generated and shown
 * once. Accounts are written through the same repository as the API, so this
 * stores in MongoDB when MONGODB_URI is configured and in the local JSON store
 * otherwise.
 */
import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import { initStore } from '../db/index.js'
import { createUser, findUserByEmail } from '../repositories/users.js'
import { validateAdminRegistration } from '../utils/validate.js'

const args = process.argv.slice(2)
const flag = (name, fallback) => {
  const index = args.indexOf(`--${name}`)
  return index >= 0 && args[index + 1] && !args[index + 1].startsWith('--') ? args[index + 1] : fallback
}

const LOWER = 'abcdefghijkmnopqrstuvwxyz'
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const DIGITS = '23456789'
const SYMBOLS = '!@#$%^&*-_=+?'
const ALL = LOWER + UPPER + DIGITS + SYMBOLS

const pick = (alphabet) => alphabet[crypto.randomInt(alphabet.length)]

function generatePassword(length = 20) {
  const chars = [pick(LOWER), pick(UPPER), pick(DIGITS), pick(SYMBOLS)]
  while (chars.length < length) chars.push(pick(ALL))
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}

const name = String(flag('name', '')).trim()
const email = String(flag('email', '')).trim().toLowerCase()
const suppliedPassword = flag('password', null)
const password = suppliedPassword || generatePassword()

const { errors, values } = validateAdminRegistration({
  name,
  email,
  password,
  confirmPassword: password,
  inviteCode: 'cli-provisioned-account',
})

if (Object.keys(errors).length) {
  console.error('\nCannot create the administrator account:')
  for (const message of Object.values(errors)) console.error(`  - ${message}`)
  console.error('\nUsage: bun run admin:create -- --name "Full Name" --email admin@city.gov.in [--password "…"]\n')
  process.exit(1)
}

const store = await initStore()

try {
  const existing = await findUserByEmail(values.email)
  if (existing) {
    console.error(`\nAn account with ${values.email} already exists (role: ${existing.role}). Nothing was changed.\n`)
    process.exitCode = 1
  } else {
    const passwordHash = await bcrypt.hash(values.password, 12)
    const user = await createUser({
      name: values.name,
      email: values.email,
      phone: '',
      address: '',
      passwordHash,
      role: 'admin',
    })

    console.log('\nAdministrator account created')
    console.log('-----------------------------')
    console.log(`Name     : ${user.name}`)
    console.log(`Email    : ${user.email}`)
    console.log(`Role     : ${user.role}`)
    if (suppliedPassword) {
      console.log('Password : (the value you supplied)')
    } else {
      console.log(`Password : ${values.password}`)
      console.log('           Shown once. Store it in a password manager now.')
    }
    console.log(`Store    : ${store.kind}`)
    console.log(`Sign in  : ${process.env.CLIENT_ORIGIN || 'http://localhost:5173'}/admin/login`)
    console.log('\nChange this password after signing in (Settings -> Account security).\n')
  }
} catch (error) {
  console.error(`\nCould not create the administrator: ${error.message}\n`)
  process.exitCode = 1
} finally {
  await store.close()
}
