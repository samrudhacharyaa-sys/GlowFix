import { getStore } from '../db/index.js'
import { coordinateValue } from '../utils/serialize.js'

const now = () => new Date().toISOString()
const dayKey = (iso) => (iso ? iso.slice(0, 10) : '')
const day = (iso) => (iso || '').slice(0, 10)
const lower = (value) => String(value || '').trim().toLowerCase()

const PRIORITY_LIST = ['Low', 'Medium', 'High', 'Critical']

const searchable = (complaint) =>
  [
    complaint.reference,
    complaint.title,
    complaint.category,
    complaint.poleNumber,
    complaint.citizenName,
    complaint.citizenEmail,
    complaint.location?.address,
    complaint.location?.landmark,
    complaint.location?.ward,
    complaint.location?.street,
  ]
    .join(' ')
    .toLowerCase()

function matchesFilters(complaint, filters = {}) {
  const { status, category, q, ward, priority, review, street, from, to, crewId, technicianId } =
    filters

  if (status && complaint.status !== status) return false
  if (category && complaint.category !== category) return false
  if (priority && (complaint.priority || 'Medium') !== priority) return false
  if (review && (complaint.review?.status || 'pending') !== review) return false
  if (ward && !lower(complaint.location?.ward).includes(lower(ward))) return false
  if (street) {
    const needle = lower(street)
    const streetName = lower(complaint.location?.street)
    const address = lower(complaint.location?.address)
    if (!streetName.includes(needle) && !address.includes(needle)) return false
  }
  if (crewId && complaint.assignment?.crewId !== crewId) return false
  if (technicianId && complaint.assignment?.technicianId !== technicianId) return false

  const created = day(complaint.createdAt)
  if (from && created < from) return false
  if (to && created > to) return false

  if (q) {
    const needle = lower(q)
    if (needle && !searchable(complaint).includes(needle)) return false
  }
  return true
}

function paginate(rows, { page = 1, limit = 10 }) {
  const total = rows.length
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const start = (safePage - 1) * limit
  return {
    items: rows.slice(start, start + limit),
    page: safePage,
    limit,
    total,
    totalPages,
  }
}

const byNewest = (a, b) => new Date(b.createdAt) - new Date(a.createdAt)

const isOverdue = (row) => {
  if (row.status === 'Resolved' || !row.targetRepairDate) return false
  return row.targetRepairDate < day(now())
}

export async function nextReference() {
  const year = new Date().getFullYear()
  const total = await getStore().complaints.count()
  let sequence = total + 1
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const reference = `GLF-${year}-${String(sequence).padStart(4, '0')}`
    const existing = await getStore().complaints.findOne({ reference })
    if (!existing) return reference
    sequence += 1
  }
  return `GLF-${year}-${Date.now().toString().slice(-6)}`
}

export async function createComplaint(data) {
  const timestamp = now()
  const reference = await nextReference()
  return getStore().complaints.insert({
    id: crypto.randomUUID(),
    reference,
    status: 'Pending',
    priority: 'Medium',
    targetRepairDate: null,
    adminNote: '',
    poleNumber: '',
    coordinates: { lat: null, lng: null },
    photos: [],
    review: { status: 'pending', reason: '', by: '', at: null },
    assignment: {
      crewId: '',
      crewName: '',
      technicianId: '',
      technicianName: '',
      assignedBy: '',
      at: null,
    },
    repair: {
      progress: 0,
      cost: null,
      partsUsed: '',
      notes: '',
      photos: [],
      completedAt: null,
      updatedBy: '',
    },
    internalNotes: [],
    statusHistory: [
      {
        status: 'Pending',
        note: 'Report submitted by the citizen.',
        changedBy: data.citizenName,
        changedByRole: 'citizen',
        at: timestamp,
      },
    ],
    createdAt: timestamp,
    updatedAt: timestamp,
    resolvedAt: null,
    ...data,
  })
}

export async function findComplaintById(id) {
  return getStore().complaints.findById(id)
}

export async function updateComplaint(id, patch) {
  return getStore().complaints.updateById(id, { ...patch, updatedAt: now() })
}

export async function deleteComplaint(id) {
  return getStore().complaints.deleteById(id)
}

export async function listForCitizen(citizenId, options = {}) {
  const rows = await getStore().complaints.find({ citizenId })
  const filtered = rows.filter((row) => matchesFilters(row, options)).sort(byNewest)
  return paginate(filtered, options)
}

export async function listAll(options = {}) {
  const rows = await getStore().complaints.find({})
  const filtered = rows.filter((row) => matchesFilters(row, options)).sort(byNewest)
  return paginate(filtered, options)
}

/** Jobs assigned to one field technician. */
export async function listAssignedTo(technicianId, options = {}) {
  const rows = await getStore().complaints.find({})
  const filtered = rows
    .filter((row) => row.assignment?.technicianId === technicianId)
    .filter((row) => matchesFilters(row, options))
    .sort(byNewest)
  return paginate(filtered, options)
}

export async function recentComplaints(limit = 5) {
  const rows = await getStore().complaints.find({})
  return rows.sort(byNewest).slice(0, limit)
}

function summarize(rows) {
  const counts = { Pending: 0, 'In Progress': 0, Resolved: 0 }
  const categories = new Map()
  const wards = new Map()
  const priorities = { Low: 0, Medium: 0, High: 0, Critical: 0 }
  const review = { pending: 0, verified: 0, rejected: 0, duplicate: 0 }
  let resolvedHours = 0
  let resolvedCount = 0
  let overdue = 0
  let unassigned = 0
  let repairCost = 0
  let repairCount = 0
  let progressTotal = 0

  for (const row of rows) {
    counts[row.status] = (counts[row.status] || 0) + 1
    categories.set(row.category, (categories.get(row.category) || 0) + 1)
    const wardName = row.location?.ward || 'Unassigned ward'
    wards.set(wardName, (wards.get(wardName) || 0) + 1)

    const priority = PRIORITY_LIST.includes(row.priority) ? row.priority : 'Medium'
    priorities[priority] += 1

    const reviewStatus = row.review?.status || 'pending'
    review[reviewStatus] = (review[reviewStatus] || 0) + 1

    if (!row.assignment?.crewId && !row.assignment?.technicianId) unassigned += 1
    if (isOverdue(row)) overdue += 1

    progressTotal += Number(row.repair?.progress) || 0
    const cost = Number(row.repair?.cost)
    if (Number.isFinite(cost) && row.repair?.cost !== null && row.repair?.cost !== '') {
      repairCost += cost
      repairCount += 1
    }

    if (row.status === 'Resolved' && row.resolvedAt) {
      const hours = (new Date(row.resolvedAt) - new Date(row.createdAt)) / 36e5
      if (Number.isFinite(hours) && hours >= 0) {
        resolvedHours += hours
        resolvedCount += 1
      }
    }
  }

  const total = rows.length
  return {
    total,
    pending: counts.Pending,
    inProgress: counts['In Progress'],
    resolved: counts.Resolved,
    resolutionRate: total ? Math.round((counts.Resolved / total) * 100) : 0,
    avgResolutionHours: resolvedCount ? Math.round(resolvedHours / resolvedCount) : 0,
    byCategory: [...categories.entries()]
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count),
    byWard: [...wards.entries()]
      .map(([ward, count]) => ({ ward, count }))
      .sort((a, b) => b.count - a.count),
    byPriority: PRIORITY_LIST.map((priority) => ({ priority, count: priorities[priority] })),
    review,
    overdue,
    unassigned,
    repairCost: Math.round(repairCost),
    avgRepairCost: repairCount ? Math.round(repairCost / repairCount) : 0,
    avgProgress: total ? Math.round(progressTotal / total) : 0,
  }
}

export function buildTrend(rows, days = 7) {
  const trend = []
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const buckets = new Map()

  for (const row of rows) {
    const key = dayKey(row.createdAt)
    buckets.set(key, (buckets.get(key) || 0) + 1)
  }

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(today)
    date.setDate(today.getDate() - offset)
    const key = date.toISOString().slice(0, 10)
    trend.push({
      date: key,
      label: date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      count: buckets.get(key) || 0,
    })
  }
  return trend
}

function buildMonthly(rows, months = 6) {
  const buckets = new Map()
  const today = new Date()

  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const date = new Date(today.getFullYear(), today.getMonth() - offset, 1)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    buckets.set(key, {
      key,
      label: date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
      count: 0,
      resolved: 0,
    })
  }

  for (const row of rows) {
    const bucket = buckets.get((row.createdAt || '').slice(0, 7))
    if (!bucket) continue
    bucket.count += 1
    if (row.status === 'Resolved') bucket.resolved += 1
  }

  return [...buckets.values()]
}

const mapPoint = (row) => ({
  id: row.id,
  reference: row.reference,
  title: row.title,
  status: row.status,
  priority: row.priority || 'Medium',
  category: row.category,
  ward: row.location?.ward || '',
  street: row.location?.street || '',
  address: row.location?.address || '',
  lat: coordinateValue(row.coordinates?.lat),
  lng: coordinateValue(row.coordinates?.lng),
})

function mapPoints(rows) {
  return rows
    .map(mapPoint)
    .filter((point) => point.lat !== null && point.lng !== null)
}

export async function statsForCitizen(citizenId) {
  const rows = await getStore().complaints.find({ citizenId })
  return { ...summarize(rows), trend: buildTrend(rows), recent: rows.sort(byNewest).slice(0, 5) }
}

export async function statsGlobal() {
  const rows = await getStore().complaints.find({})
  const citizens = new Set(rows.map((row) => row.citizenId))
  const summary = summarize(rows)
  return {
    ...summary,
    trend: buildTrend(rows),
    citizens: citizens.size,
    recent: [...rows].sort(byNewest).slice(0, 6),
    mapPoints: mapPoints(rows),
  }
}

export async function statsForTechnician(technicianId) {
  const rows = (await getStore().complaints.find({})).filter(
    (row) => row.assignment?.technicianId === technicianId,
  )
  const summary = summarize(rows)
  return {
    assigned: summary.total,
    pending: summary.pending,
    inProgress: summary.inProgress,
    resolved: summary.resolved,
    overdue: summary.overdue,
    recent: [...rows].sort(byNewest).slice(0, 5),
  }
}

/** Analytics and reports for the admin control room. */
export async function report({ from = '', to = '' } = {}) {
  const rows = (await getStore().complaints.find({})).filter((row) =>
    matchesFilters(row, { from, to }),
  )
  const summary = summarize(rows)

  const repaired = rows.filter((row) => row.status === 'Resolved' && row.targetRepairDate)
  const onTime = repaired.filter((row) => day(row.resolvedAt) <= row.targetRepairDate).length

  return {
    range: { from, to },
    ...summary,
    monthly: buildMonthly(rows),
    sla: {
      withTarget: rows.filter((row) => Boolean(row.targetRepairDate)).length,
      breached: summary.overdue,
      onTime,
      complianceRate: repaired.length ? Math.round((onTime / repaired.length) * 100) : 0,
    },
    busiestWard: summary.byWard[0] || null,
    topCategory: summary.byCategory[0] || null,
    crewsBusy: rows.filter((row) => row.repair?.progress > 0 && row.status !== 'Resolved').length,
  }
}
