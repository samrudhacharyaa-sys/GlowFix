/**
 * Append-only audit trail for every administrative action.
 *
 * Entries are only read through the authenticated /api/admin and
 * /api/owner endpoints, never through a citizen-facing serializer.
 */
import { getStore } from '../db/index.js'

const newest = (a, b) => new Date(b.at) - new Date(a.at)
const day = (iso) => (iso || '').slice(0, 10)
const lower = (value) => String(value || '').trim().toLowerCase()

const searchable = (entry) =>
  [entry.actorName, entry.actorRole, entry.action, entry.targetType, entry.targetLabel, entry.details]
    .join(' ')
    .toLowerCase()

export async function recordAudit({
  actor,
  action,
  targetType = '',
  targetId = '',
  targetLabel = '',
  details = '',
}) {
  const entry = {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    actorId: actor?.id || '',
    actorName: actor?.name || '',
    actorRole: actor?.role || 'admin',
    action,
    targetType,
    targetId,
    targetLabel,
    details,
  }

  await getStore().audit.insert(entry)
  return entry
}

export async function listAudit({
  page = 1,
  limit = 20,
  q = '',
  action = '',
  from = '',
  to = '',
  targetId = '',
} = {}) {
  const needle = lower(q)
  const rows = (await getStore().audit.find({}))
    .filter((entry) => {
      if (action && entry.action !== action) return false
      if (targetId && entry.targetId !== targetId) return false
      const when = day(entry.at)
      if (from && when < from) return false
      if (to && when > to) return false
      if (needle && !searchable(entry).includes(needle)) return false
      return true
    })
    .sort(newest)

  const total = rows.length
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const start = (safePage - 1) * limit

  return { items: rows.slice(start, start + limit), page: safePage, limit, total, totalPages }
}

export async function listAuditForTarget(targetType, targetId, limit = 60) {
  const rows = await getStore().audit.find({ targetType, targetId })
  return rows.sort(newest).slice(0, limit)
}
