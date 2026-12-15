/**
 * Seeds the database. Run with `npm run seed`.
 * Pass `--fresh` to wipe complaints and rebuild the demo dataset.
 */
import { initStore } from '../db/index.js'
import { ensureAdmin, seedDemoData } from '../services/bootstrap.js'

const force = process.argv.includes('--fresh')

const store = await initStore()
await ensureAdmin(store)
const result = await seedDemoData(store, { force })

console.log(
  result.seeded
    ? `Seeded ${result.count} demo complaints.`
    : `Database already has ${result.count} complaints — nothing to do (use --fresh to rebuild).`,
)
await store.close()
process.exit(0)
