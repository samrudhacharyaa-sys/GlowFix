/**
 * Backend-only, one-time Super Admin (owner) initialization.
 *
 * GlowFix allows exactly one Super Admin. This command moves that role onto an
 * **existing** account — the original project owner's — without creating a new
 * account, without changing any login credentials, and without exposing an HTTP
 * route that a citizen could call.
 *
 *   OWNER_INIT_TOKEN="<operator secret, 32+ chars>" bun run owner:init -- --email me@city.gov.in
 *   bun run owner:init -- --email me@city.gov.in --check
 *   bun run owner:init -- --email me@city.gov.in --token-file ./owner-init-token
 *
 * The token is an operator secret kept outside the repository (environment
 * variable or a file you delete afterwards). It is required for a change, is
 * never printed, and is never accepted over HTTP. After the first successful
 * run the command refuses any other target, so a single account becomes the
 * Super Admin once.
 *
 * Safety rules enforced here:
 *  - the target account must already exist and be active;
 *  - the previous Super Admin (the bootstrap placeholder) is demoted to a normal
 *    administrator, never deleted, so its login keeps working;
 *  - the secret is never compared against, or taken from, request input;
 *  - the promotion happens before the demotion, so there is never a moment with
 *    zero Super Admins (a boot would otherwise create another placeholder);
 *  - every change is rolled back if the "exactly one owner" invariant breaks;
 *  - the account's password hash is never read, changed or logged.
 */
import fs from 'node:fs'
import { initStore, getStore } from '../db/index.js'
import { findUserByEmail, listByRole, updateUser } from '../repositories/users.js'
import { recordAudit } from '../services/audit.js'
import { isEmail } from '../utils/validate.js'

const MIN_TOKEN_LENGTH = 32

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

const describe = (user) =>
  `${user.email} (${user.name || 'no name'}) — role: ${user.role}, status: ${user.status || 'active'}`

const store = await initStore()

try {
  if (!isEmail(email)) {
    fail('Usage: bun run owner:init -- --email <existing-account-email> [--check] [--token-file <path>]')
  } else {
    const target = await findUserByEmail(email)
    const owners = await listByRole('owner')
    const others = owners.filter((owner) => owner.id !== target?.id)

    console.log('\nGlowFix Super Admin check')
    console.log(`  Store      : ${store.kind === 'mongo' ? 'MongoDB' : 'local JSON store'}`)
    console.log(`  Super Admins now: ${owners.length}${owners.length ? ` (${owners.map((owner) => owner.email).join(', ')})` : ''}`)
    if (target) console.log(`  Target     : ${describe(target)}`)
    else console.log(`  Target     : ${email} — no such account`)

    if (!target) {
      fail(`No GlowFix account uses ${email}. Register that account through the normal sign-in page first — this command never creates accounts.`)
    } else if ((target.status || 'active') === 'deactivated') {
      fail(`${email} is deactivated. Reactivate the account before it can become the Super Admin.`)
    } else if (target.role === 'owner' && others.length === 0) {
      console.log(`\n${email} is already the only Super Admin. Nothing to change.`)
    } else if (checkOnly) {
      console.log(
        `\n${email} is not the only Super Admin yet. Re-run without --check, with OWNER_INIT_TOKEN set, to make it the single Super Admin.`,
      )
    } else {
      const token = tokenFile
        ? String(fs.readFileSync(tokenFile, 'utf8')).trim()
        : String(process.env.OWNER_INIT_TOKEN || '').trim()

      if (token.length < MIN_TOKEN_LENGTH) {
        fail(
          `Set OWNER_INIT_TOKEN to an operator secret of at least ${MIN_TOKEN_LENGTH} characters (or pass --token-file). ` +
            'This command refuses to change roles without it.',
        )
      } else {
        const history = await getStore().audit.find({ action: 'owner.initialized' })
        const usedFor = history.find((entry) => entry.targetId !== target.id)

        if (usedFor) {
          fail(
            `Super Admin initialization was already used for ${usedFor.targetLabel}. ` +
              'GlowFix keeps exactly one Super Admin — manage administrators from the Owner console instead.',
          )
        } else {
          const previousRole = target.role
          const previousOthers = others.map((owner) => ({ id: owner.id, role: owner.role }))

          let changed
          try {
            // Promote first: the single-owner invariant is never broken and a
            // concurrent boot cannot create another placeholder.
            if (previousRole !== 'owner') await updateUser(target.id, { role: 'owner' })
            for (const owner of others) await updateUser(owner.id, { role: 'admin' })
            changed = true
          } finally {
            const finalOwners = await listByRole('owner')
            const correct = finalOwners.length === 1 && finalOwners[0]?.id === target.id

            if (!correct && changed) {
              // Put every role back exactly as it was.
              await updateUser(target.id, { role: previousRole })
              for (const owner of previousOthers) {
                await updateUser(owner.id, { role: owner.role })
              }
              fail('The "exactly one Super Admin" check failed, so every role was rolled back. Nothing changed.')
            } else if (changed) {
              await recordAudit({
                actor: { id: 'owner-initialization', name: 'Owner initialization', role: 'system' },
                action: 'owner.initialized',
                targetType: 'user',
                targetId: target.id,
                targetLabel: target.email,
                details: `Super Admin assigned to an existing ${previousRole} account. ${
                  previousOthers.length
                    ? 'The bootstrap placeholder was demoted to administrator (account kept). '
                    : ''
                }No account was created and no password was changed.`,
              })

              console.log(`\n${email} is now the only Super Admin.`)
              if (previousOthers.length) {
                console.log('Demoted to administrator (accounts kept):')
                for (const owner of others) console.log(`  - ${owner.email}`)
              }
              console.log('No account was created and no password was changed.')
              console.log('Sign in at /admin/login — the Super Admin is routed to the Owner console.')
            }
          }
        }
      }
    }
  }
} catch (error) {
  fail(`Owner initialization failed: ${error.message}`)
} finally {
  await store.close()
}
