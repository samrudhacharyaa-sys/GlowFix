export function defaultSettings() {
  return {
    // Light Mode is the default for new accounts; Dark Mode stays available.
    theme: 'light',
    language: 'en',
    notifications: {
      emailUpdates: true,
      smsUpdates: false,
      resolutionAlerts: true,
      weeklyDigest: false,
    },
  }
}

export function normalizeSettings(settings) {
  const base = defaultSettings()
  return {
    ...base,
    ...(settings || {}),
    notifications: { ...base.notifications, ...(settings?.notifications || {}) },
  }
}

export function publicUser(user) {
  if (!user) return null
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    status: user.status || 'active',
    address: user.address || '',
    settings: normalizeSettings(user.settings),
    // The TOTP secret is never serialized: only whether it is switched on.
    twoFactorEnabled: Boolean(user.twoFactor?.enabled),
    createdAt: user.createdAt,
  }
}

const EMPTY_REVIEW = { status: 'pending', reason: '', by: '', at: null }
const EMPTY_ASSIGNMENT = {
  crewId: '',
  crewName: '',
  technicianId: '',
  technicianName: '',
  assignedBy: '',
  at: null,
}
const EMPTY_REPAIR = {
  progress: 0,
  cost: null,
  partsUsed: '',
  notes: '',
  photos: [],
  completedAt: null,
  updatedBy: '',
}

const publicLocation = (complaint) => ({
  address: complaint.location?.address || '',
  landmark: complaint.location?.landmark || '',
  ward: complaint.location?.ward || '',
  street: complaint.location?.street || '',
})

/** A scanned pole sticker may show where a pole is, never its internal notes. */
export function publicPole(pole) {
  if (!pole) return null
  return {
    id: pole.id,
    code: pole.code,
    ward: pole.ward || '',
    street: pole.street || '',
    address: pole.address || '',
    status: pole.status || 'Working',
    lat: coordinateValue(pole.lat),
    lng: coordinateValue(pole.lng),
    lastInspectedAt: pole.lastInspectedAt || null,
  }
}

/** A missing pin stays null: Number(null) is 0, which would plot at 0, 0. */
export const coordinateValue = (value) => {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

const publicCoordinates = (complaint) => ({
  lat: coordinateValue(complaint.coordinates?.lat),
  lng: coordinateValue(complaint.coordinates?.lng),
})

/** Citizen-facing complaint: never includes internal notes or review data. */
export function publicComplaint(complaint) {
  if (!complaint) return null
  return {
    id: complaint.id,
    reference: complaint.reference,
    citizenId: complaint.citizenId,
    citizenName: complaint.citizenName,
    citizenEmail: complaint.citizenEmail || '',
    citizenPhone: complaint.citizenPhone || '',
    title: complaint.title,
    category: complaint.category,
    location: publicLocation(complaint),
    poleNumber: complaint.poleNumber || '',
    coordinates: publicCoordinates(complaint),
    description: complaint.description,
    photos: complaint.photos || [],
    status: complaint.status,
    adminNote: complaint.adminNote || '',
    statusHistory: complaint.statusHistory || [],
    createdAt: complaint.createdAt,
    updatedAt: complaint.updatedAt,
    resolvedAt: complaint.resolvedAt || null,
  }
}

/** Full administrative record, including review, assignment and repair data. */
export function adminComplaint(complaint) {
  if (!complaint) return null
  return {
    ...publicComplaint(complaint),
    poleNumber: complaint.poleNumber || '',
    coordinates: publicCoordinates(complaint),
    priority: complaint.priority || 'Medium',
    targetRepairDate: complaint.targetRepairDate || null,
    review: { ...EMPTY_REVIEW, ...(complaint.review || {}) },
    assignment: { ...EMPTY_ASSIGNMENT, ...(complaint.assignment || {}) },
    repair: { ...EMPTY_REPAIR, ...(complaint.repair || {}) },
    internalNotes: complaint.internalNotes || [],
  }
}

/** What an assigned field technician may see: no internal admin comments. */
export function technicianComplaint(complaint) {
  if (!complaint) return null
  return {
    id: complaint.id,
    reference: complaint.reference,
    citizenName: complaint.citizenName,
    citizenPhone: complaint.citizenPhone || '',
    title: complaint.title,
    category: complaint.category,
    location: publicLocation(complaint),
    poleNumber: complaint.poleNumber || '',
    coordinates: publicCoordinates(complaint),
    description: complaint.description,
    photos: complaint.photos || [],
    status: complaint.status,
    priority: complaint.priority || 'Medium',
    targetRepairDate: complaint.targetRepairDate || null,
    assignment: { ...EMPTY_ASSIGNMENT, ...(complaint.assignment || {}) },
    repair: { ...EMPTY_REPAIR, ...(complaint.repair || {}) },
    statusHistory: complaint.statusHistory || [],
    createdAt: complaint.createdAt,
    updatedAt: complaint.updatedAt,
    resolvedAt: complaint.resolvedAt || null,
  }
}

/** Control room summary: adds priority, review and assignment state. */
export function adminComplaintSummary(complaint) {
  if (!complaint) return null
  return {
    ...publicComplaintSummary(complaint),
    priority: complaint.priority || 'Medium',
    review: { ...EMPTY_REVIEW, ...(complaint.review || {}) },
    assignment: { ...EMPTY_ASSIGNMENT, ...(complaint.assignment || {}) },
    targetRepairDate: complaint.targetRepairDate || null,
    repairProgress: Number(complaint.repair?.progress) || 0,
  }
}

export function publicComplaintSummary(complaint) {
  const full = publicComplaint(complaint)
  if (!full) return null
  return {
    id: full.id,
    reference: full.reference,
    citizenId: full.citizenId,
    citizenName: full.citizenName,
    title: full.title,
    category: full.category,
    location: full.location,
    poleNumber: full.poleNumber,
    coordinates: full.coordinates,
    status: full.status,
    photos: full.photos,
    createdAt: full.createdAt,
    updatedAt: full.updatedAt,
    resolvedAt: full.resolvedAt,
  }
}
