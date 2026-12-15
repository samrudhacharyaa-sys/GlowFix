/**
 * Backend-only administrator password recovery.
 *
 * Used when the single-use email link cannot be delivered (no email provider is
 * configured). This is a command on the server, not an API route: there is no
 * public reset endpoint and no way for a citizen to call it.
 *
 *   bun run admin:recover -- --email samrudh.acharya@glowfix.gov.in --check
 *   ADMIN_RECOVERY_TOKEN="<operator secret, 32+ chars>" bun run admin:recover -- --email samrudh.acharya@glowfix.gov.in
 *
 * What it does, and what it never does:
 *  - keeps the existing account, its email and its administrator role;
 *  - never creates an account and never promotes a citizen;
 *  - replaces the password with a fresh random one, hashed with bcrypt (12),
 *    and writes it once to server/data/recovery-credentials.txt (mode 0600);
 *  - never prints the password and never reveals the old one;
 *  - bumps the session version, so every existing session is signed out;
 *  - records the recovery in the audit log and cancels unused reset links.
 *
 * Delete the credentials file once the password is in your password manager.
 */
import fsp from 'node:fs/promises'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import { config } from '../config.js'
import { initStore, getStore } from '../db/index.js'
import { findUserByEmail, updateUser } from '../repositories/users.js'
import { generateStrongPassword } from '../utils/password.js'
import { isEmail } from '../utils/validate.js'
import { recordAudit } from '../services/audit.js'

const MIN_TOKEN_LENGTH = 32
const STAFF_ROLES = ['admin', 'owner']

const args = process.argv.slice(2)
const flag = (name, fallback = null) => {
  const index = args.indexOf(`--${name}`)
  return index >= 0 && args[index + 1] && !args[index + 1].startsWith('--') ? args[index + 1] : fallback
}

const email = String(flag('email', '')).trim().toLowerCase()
const checkOnly = args.includes('--check')
const tokenFile = flag('token-file')

const fail = (message) => {
  console.error(`\n${message}\n`)
  process.exitCode = 1
}

const store = await initStore()

try {
  if (!isEmail(email)) {
    fail('Usage: bun run admin:recover -- --email <existing-staff-email> [--check] [--token-file <path>]')
  } else {
    const user = await findUserByEmail(email)

    console.log('\nGlowFix administrator recovery')
    console.log(`  Store : ${store.kind === 'mongo' ? 'MongoDB' : 'local JSON store'}`)
    if (!user) {
      console.log(`  Target: ${email} — no such account`)
    } else {
      console.log(`  Target: ${email} (${user.name || 'no name'}) — role: ${user.role}, status: ${user.status || 'active'}`)
      console.log(`  Sessions: ${Number(user.tokenVersion) || 0} session version(s) signed out on reset`)
    }

    if (!user) {
      fail('No GlowFix account uses that address. This command never creates accounts.')
    } else if (!STAFF_ROLES.includes(user.role)) {
      fail(`${email} is a ${user.role} account, not an administrator. This command only recovers administrator accounts.`)
    } else if ((user.status || 'active') === 'deactivated') {
      fail(`${email} is deactivated. Reactivate it from the Owner console before recovering its password.`)
    } else if (checkOnly) {
      console.log('\nThe account exists and is an active administrator. Run again without --check, with ADMIN_RECOVERY_TOKEN set, to replace its password.')
    } else {
      const token = tokenFile
        ? String(await fsp.readFile(tokenFile, 'utf8')).trim()
        : String(process.env.ADMIN_RECOVERY_TOKEN || '').trim()

      if (token.length < MIN_TOKEN_LENGTH) {
        fail(
          `Set ADMIN_RECOVERY_TOKEN to an operator secret of at least ${MIN_TOKEN_LENGTH} characters ` +
            '(or pass --token-file). This command refuses to change a password without it.',
        )
      } else {
        const password = generateStrongPassword(24)
        const passwordHash = await bcrypt.hash(password, 12)

        const updated = await updateUser(user.id, {
          passwordHash,
          passwordChangedAt: new Date().toISOString(),
          tokenVersion: (Number(user.tokenVersion) || 0) + 1,
        })

        // Any unused email link for this account stops working.
        for (const record of await getStore().passwordResets.find({ userId: user.id })) {
          if (!record.usedAt) await getStore().passwordResets.updateById(record.id, { usedAt: new Date().toISOString() })
        }

        const file = path.resolve(
          path.dirname(config.ownerCredentialsFile),
          'recovery-credentials.txt',
        )
        await fsp.writeFile(
          file,
          [
            'GlowFix — administrator password recovery',
            `Generated : ${new Date().toLocaleString()}`,
            `Email     : ${updated.email}`,
            `Password  : ${password}`,
            '',
            'Sign in at /admin/login with this password, then change it in the control room.',
            'Delete this file after storing the password in a password manager.',
            '',
          ].join('\n'),
          { encoding: 'utf8', mode: 0o600 },
        )
        await fsp.chmod(file, 0o600).catch(() => {})

        await recordAudit({
          actor: { id: 'owner-recovery', name: 'Owner recovery', role: 'system' },
          action: 'password.recovered',
          targetType: 'user',
          targetId: updated.id,
          targetLabel: updated.email,
          details:
            'Administrator password replaced by the backend-only recovery command. ' +
            'Existing sessions were revoked and the account, email and role were kept.',
        })

        console.log(`\nPassword replaced for ${updated.email}.`)
        console.log(`New password written to ${file} (not printed here).`)
        console.log('Every existing session was signed out. The account, email and role were kept.')
      }
    }
  }
} catch (error) {
  fail(`Administrator recovery failed: ${error.message}`)
} finally {
  await store.close()
}
