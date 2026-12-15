import { config } from './config.js'
import { getStore, initStore } from './db/index.js'
import { createApp } from './app.js'
import { ensureAdmin, ensureDirectory, seedDemoData } from './services/bootstrap.js'
import { ensureOwner } from './services/owner.js'
import { listByRole } from './repositories/users.js'
import { MAX_ACTIVE_ADMINS } from './services/admin-accounts.js'
import { warmUpVisionModel } from './services/image-verification.js'

async function main() {
  const store = await initStore()

  // The Owner is created before anything else so there is always exactly one
  // account that can manage administrator invitations.
  await ensureOwner()

  // Wards, crews and poles power the admin control room; demo records are only
  // created when those collections are still empty.
  await ensureDirectory()

  if (config.seedDemoAdmin) await ensureAdmin(store)
  if (config.seedDemo) {
    await seedDemoData(store)
  }

  const app = createApp()
  const server = app.listen(config.port, config.host, async () => {
    const owners = await listByRole('owner')
    console.log(`\n  GlowFix API  ->  http://${config.host}:${config.port}`)
    console.log(`  Data store   ->  ${getStore().kind}`)
    console.log(
      `  Super Admin  ->  ${
        owners[0]?.email ||
        `not assigned — run  bun run owner:init -- --email <existing account>`
      }`,
    )
    console.log(`  Admin limit  ->  ${MAX_ACTIVE_ADMINS} active administrators`)
    console.log(`  Demo admin   ->  ${config.admin.email}`)
    console.log(`  Uploads      ->  ${config.uploadDir}`)
    console.log(`  Vision model ->  ${config.visionEnabled ? config.visionModel : 'disabled'}\n`)
    if (config.visionEnabled) warmUpVisionModel()
  })

  const shutdown = async (signal) => {
    console.log(`\n[server] ${signal} received, shutting down.`)
    server.close(async () => {
      await getStore().close()
      process.exit(0)
    })
    setTimeout(() => process.exit(0), 5000).unref()
  }

  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
}

main().catch((error) => {
  console.error('[server] Failed to start:', error)
  process.exit(1)
})
