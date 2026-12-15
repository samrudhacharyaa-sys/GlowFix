export const COMPLAINT_STATUSES = ['Pending', 'In Progress', 'Resolved']

export const COMPLAINT_CATEGORIES = [
  'Light not working',
  'Flickering light',
  'Dim or weak light',
  'Day burner (on in daylight)',
  'Damaged pole or fitting',
  'Other issue',
]

export const STATUS_LABELS = {
  Pending: 'Pending',
  'In Progress': 'In Progress',
  Resolved: 'Resolved',
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const text = (value) => (typeof value === 'string' ? value.trim() : '')
const digits = (value) => String(value ?? '').replace(/\D/g, '')

export const isEmail = (value) => EMAIL_RE.test(text(value))

export function validateRegistration(input = {}) {
  const errors = {}
  const name = text(input.name)
  const email = text(input.email).toLowerCase()
  const phone = digits(input.phone)
  const password = typeof input.password === 'string' ? input.password : ''
  const confirmPassword = typeof input.confirmPassword === 'string' ? input.confirmPassword : undefined

  if (name.length < 2) errors.name = 'Enter your full name.'
  else if (name.length > 60) errors.name = 'Name must be 60 characters or fewer.'

  if (!isEmail(email)) errors.email = 'Enter a valid email address.'

  if (phone.length !== 10) errors.phone = 'Enter a 10-digit mobile number.'

  if (password.length < 8) errors.password = 'Password must be at least 8 characters.'
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.password = 'Use at least one letter and one number.'
  }

  if (confirmPassword !== undefined && confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match.'
  }

  return { errors, values: { name, email, phone, password } }
}

export const ADMIN_PASSWORD_MIN = 12

/** Returns the password rules an administrator password is still missing. */
export function passwordRequirements(password = '') {
  const missing = []
  if (password.length < ADMIN_PASSWORD_MIN) missing.push(`at least ${ADMIN_PASSWORD_MIN} characters`)
  if (!/[a-z]/.test(password)) missing.push('a lowercase letter')
  if (!/[A-Z]/.test(password)) missing.push('an uppercase letter')
  if (!/\d/.test(password)) missing.push('a number')
  if (!/[^A-Za-z0-9]/.test(password)) missing.push('a symbol')
  return missing
}

/**
 * Admin self-registration. Always requires a valid single-use invite code, so
 * this can never be used by a citizen to grant themselves administrator access.
 */
export function validateAdminRegistration(input = {}) {
  const errors = {}
  const name = text(input.name)
  const email = text(input.email).toLowerCase()
  const password = typeof input.password === 'string' ? input.password : ''
  const confirmPassword = typeof input.confirmPassword === 'string' ? input.confirmPassword : ''
  const inviteCode = text(input.inviteCode)

  if (name.length < 2) errors.name = 'Enter the administrator\u2019s full name.'
  else if (name.length > 60) errors.name = 'Name must be 60 characters or fewer.'

  if (!isEmail(email)) errors.email = 'Enter a valid email address.'

  if (passwordRequirements(password).length) {
    errors.password = `Use at least ${ADMIN_PASSWORD_MIN} characters with upper and lower case, a number and a symbol.`
  }

  if (confirmPassword !== password) errors.confirmPassword = 'Passwords do not match.'

  if (inviteCode.length < 16) errors.inviteCode = 'Enter the administrator invite code.'

  return { errors, values: { name, email, password, inviteCode } }
}

/** First-time Owner (Super Admin) setup from the setup page. */
export function validateOwnerSetup(input = {}) {
  const errors = {}
  const name = text(input.name)
  const email = text(input.email).toLowerCase()
  const password = typeof input.password === 'string' ? input.password : ''
  const confirmPassword = typeof input.confirmPassword === 'string' ? input.confirmPassword : ''

  if (name.length < 2) errors.name = 'Enter your full name.'
  else if (name.length > 60) errors.name = 'Name must be 60 characters or fewer.'

  if (!isEmail(email)) errors.email = 'Enter a valid email address.'

  if (passwordRequirements(password).length) {
    errors.password = `Use at least ${ADMIN_PASSWORD_MIN} characters with upper and lower case, a number and a symbol.`
  }

  if (confirmPassword !== password) errors.confirmPassword = 'Passwords do not match.'

  return { errors, values: { name, email, password } }
}

/** A new password submitted with a single-use reset link. */
export function validateAdminPasswordReset(input = {}) {
  const errors = {}
  const token = text(input.token)
  const password = typeof input.password === 'string' ? input.password : ''
  const confirmPassword = typeof input.confirmPassword === 'string' ? input.confirmPassword : ''

  if (token.length < 20) errors.token = 'This reset link is not valid.'

  if (passwordRequirements(password).length) {
    errors.password = `Use at least ${ADMIN_PASSWORD_MIN} characters with upper and lower case, a number and a symbol.`
  }

  if (confirmPassword !== password) errors.confirmPassword = 'Passwords do not match.'

  return { errors, values: { token, password } }
}

export function validateLogin(input = {}) {
  const errors = {}
  const email = text(input.email).toLowerCase()
  const password = typeof input.password === 'string' ? input.password : ''

  if (!isEmail(email)) errors.email = 'Enter a valid email address.'
  if (!password) errors.password = 'Enter your password.'

  return { errors, values: { email, password } }
}

export function validateComplaint(input = {}) {
  const errors = {}
  const title = text(input.title)
  const category = text(input.category)
  const address = text(input.address)
  const landmark = text(input.landmark)
  const ward = text(input.ward)
  const street = text(input.street)
  const poleNumber = text(input.poleNumber)
  const lat = input.lat === '' || input.lat === undefined || input.lat === null ? null : Number(input.lat)
  const lng = input.lng === '' || input.lng === undefined || input.lng === null ? null : Number(input.lng)
  const description = text(input.description)

  if (title.length < 4) errors.title = 'Add a short title for the fault.'
  else if (title.length > 90) errors.title = 'Keep the title under 90 characters.'

  if (!COMPLAINT_CATEGORIES.includes(category)) errors.category = 'Choose a fault type.'

  if (address.length < 5) errors.address = 'Enter the street or area where the light is.'
  else if (address.length > 180) errors.address = 'Address must be 180 characters or fewer.'

  if (landmark.length < 2) errors.landmark = 'Add a nearby landmark to help our crew.'
  else if (landmark.length > 120) errors.landmark = 'Landmark must be 120 characters or fewer.'

  if (ward.length > 60) errors.ward = 'Ward name must be 60 characters or fewer.'

  if (street.length > 120) errors.street = 'Street name must be 120 characters or fewer.'

  if (poleNumber.length > 30) errors.poleNumber = 'Pole number must be 30 characters or fewer.'

  if (lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) {
    errors.lat = 'The latitude must be between -90 and 90.'
  }
  if (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180)) {
    errors.lng = 'The longitude must be between -180 and 180.'
  }

  if (description.length < 15) errors.description = 'Describe the fault in at least 15 characters.'
  else if (description.length > 600) errors.description = 'Keep the description under 600 characters.'

  return {
    errors,
    values: {
      title,
      category,
      address,
      landmark,
      ward,
      street,
      poleNumber,
      coordinates: { lat, lng },
      description,
    },
  }
}

export function validateStatusUpdate(input = {}) {
  const errors = {}
  const status = text(input.status)
  const note = text(input.note)

  if (!COMPLAINT_STATUSES.includes(status)) errors.status = 'Choose a valid status.'
  if (note.length > 500) errors.note = 'Notes must be 500 characters or fewer.'

  return { errors, values: { status, note } }
}

export function validateProfile(input = {}) {
  const errors = {}
  const name = text(input.name)
  const phone = digits(input.phone)
  const address = text(input.address)

  if (name.length < 2) errors.name = 'Enter your full name.'
  else if (name.length > 60) errors.name = 'Name must be 60 characters or fewer.'

  if (phone.length !== 10) errors.phone = 'Enter a 10-digit mobile number.'
  if (address.length > 180) errors.address = 'Address must be 180 characters or fewer.'

  return { errors, values: { name, phone, address } }
}

export function validatePasswordChange(input = {}) {
  const errors = {}
  const currentPassword = typeof input.currentPassword === 'string' ? input.currentPassword : ''
  const newPassword = typeof input.newPassword === 'string' ? input.newPassword : ''

  if (!currentPassword) errors.currentPassword = 'Enter your current password.'
  if (newPassword.length < 8) errors.newPassword = 'New password must be at least 8 characters.'
  else if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
    errors.newPassword = 'Use at least one letter and one number.'
  } else if (newPassword === currentPassword) {
    errors.newPassword = 'Choose a password you have not used before.'
  }

  return { errors, values: { currentPassword, newPassword } }
}

export const PRIORITIES = ['Low', 'Medium', 'High', 'Critical']
export const REVIEW_DECISIONS = ['verified', 'rejected', 'duplicate']
export const POLE_STATUSES = ['Working', 'Faulty', 'Under repair', 'Retired']
export const CREW_STATUSES = ['Available', 'On assignment', 'On leave']

const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(value).getTime())
const optionalNumber = (value) => (value === '' || value === undefined || value === null ? null : Number(value))

/** Verify, reject or mark a report as a duplicate, always with a reason. */
export function validateReview(input = {}) {
  const errors = {}
  const decision = text(input.decision).toLowerCase()
  const reason = text(input.reason)

  if (!REVIEW_DECISIONS.includes(decision)) errors.decision = 'Choose verify, reject or duplicate.'
  if (decision !== 'verified' && reason.length < 5) {
    errors.reason = 'Give a short reason for this decision.'
  }
  if (reason.length > 400) errors.reason = 'Keep the reason under 400 characters.'

  return { errors, values: { decision, reason } }
}

/** Assign a crew and/or technician, set priority and a target repair date. */
export function validateAssignment(input = {}) {
  const errors = {}
  const crewId = text(input.crewId)
  const technicianId = text(input.technicianId)
  const priority = text(input.priority)
  const targetRepairDate = text(input.targetRepairDate)
  const note = text(input.note)

  if (priority && !PRIORITIES.includes(priority)) errors.priority = 'Choose a valid priority.'
  if (targetRepairDate && !isDay(targetRepairDate)) {
    errors.targetRepairDate = 'Choose a valid target repair date.'
  }
  if (note.length > 500) errors.note = 'Keep the note under 500 characters.'

  return {
    errors,
    values: { crewId, technicianId, priority, targetRepairDate, note },
  }
}

/** Repair progress reported by an administrator or the assigned technician. */
export function validateProgress(input = {}) {
  const errors = {}
  const progress = optionalNumber(input.progress)
  const note = text(input.note)
  const status = text(input.status)

  if (progress === null || !Number.isFinite(progress) || progress < 0 || progress > 100) {
    errors.progress = 'Enter progress between 0 and 100.'
  }
  if (status && !['In Progress', 'Resolved'].includes(status)) {
    errors.status = 'Choose a valid progress status.'
  }
  if (note.length > 500) errors.note = 'Keep the note under 500 characters.'

  return { errors, values: { progress, note, status } }
}

/** Repair cost and parts used, recorded when a job is completed. */
export function validateRepair(input = {}) {
  const errors = {}
  const cost = optionalNumber(input.cost)
  const partsUsed = text(input.partsUsed)
  const notes = text(input.notes)

  if (cost !== null && (!Number.isFinite(cost) || cost < 0 || cost > 10000000)) {
    errors.cost = 'Enter the repair cost in rupees.'
  }
  if (partsUsed.length > 400) errors.partsUsed = 'Keep parts used under 400 characters.'
  if (notes.length > 600) errors.notes = 'Keep repair notes under 600 characters.'
  if (cost === null && !partsUsed && !notes) {
    errors.cost = 'Add a cost, the parts used or a short repair note.'
  }

  return { errors, values: { cost, partsUsed, notes } }
}

export function validateInternalNote(input = {}) {
  const errors = {}
  const note = text(input.note)

  if (note.length < 3) errors.note = 'Write an internal note.'
  else if (note.length > 800) errors.note = 'Keep the note under 800 characters.'

  return { errors, values: { note } }
}

export function validatePole(input = {}) {
  const errors = {}
  const code = text(input.code)
  const ward = text(input.ward)
  const street = text(input.street)
  const address = text(input.address)
  const status = text(input.status) || 'Working'
  const lat = optionalNumber(input.lat)
  const lng = optionalNumber(input.lng)
  const notes = text(input.notes)
  const lastInspectedAt = text(input.lastInspectedAt)

  if (code.length < 2) errors.code = 'Enter the pole number painted on the pole.'
  else if (code.length > 30) errors.code = 'Pole numbers must be 30 characters or fewer.'
  if (!ward) errors.ward = 'Choose the ward this pole belongs to.'
  if (street.length > 120) errors.street = 'Street must be 120 characters or fewer.'
  if (address.length > 180) errors.address = 'Address must be 180 characters or fewer.'
  if (!POLE_STATUSES.includes(status)) errors.status = 'Choose a valid pole status.'
  if (lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) {
    errors.lat = 'Latitude must be between -90 and 90.'
  }
  if (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180)) {
    errors.lng = 'Longitude must be between -180 and 180.'
  }
  if (notes.length > 400) errors.notes = 'Keep notes under 400 characters.'
  if (lastInspectedAt && !isDay(lastInspectedAt)) {
    errors.lastInspectedAt = 'Choose a valid inspection date.'
  }

  return {
    errors,
    values: {
      code,
      ward,
      street,
      address,
      status,
      lat,
      lng,
      notes,
      lastInspectedAt: lastInspectedAt || null,
    },
  }
}

export function validateWard(input = {}) {
  const errors = {}
  const name = text(input.name)
  const code = text(input.code)
  const zone = text(input.zone)
  const councillor = text(input.councillor)
  const population = optionalNumber(input.population)

  if (name.length < 3) errors.name = 'Enter the ward name.'
  else if (name.length > 80) errors.name = 'Ward name must be 80 characters or fewer.'
  if (code.length > 20) errors.code = 'Ward code must be 20 characters or fewer.'
  if (zone.length > 60) errors.zone = 'Zone must be 60 characters or fewer.'
  if (councillor.length > 80) errors.councillor = 'Councillor name must be 80 characters or fewer.'
  if (population !== null && (!Number.isFinite(population) || population < 0 || population > 10000000)) {
    errors.population = 'Enter a valid population.'
  }

  return { errors, values: { name, code, zone, councillor, population } }
}

export function validateCrew(input = {}) {
  const errors = {}
  const name = text(input.name)
  const ward = text(input.ward)
  const lead = text(input.lead)
  const phone = digits(input.phone)
  const members = optionalNumber(input.members)
  const status = text(input.status) || 'Available'

  if (name.length < 3) errors.name = 'Enter the crew name.'
  else if (name.length > 80) errors.name = 'Crew name must be 80 characters or fewer.'
  if (!ward) errors.ward = 'Choose the ward this crew works in.'
  if (lead.length > 80) errors.lead = 'Lead name must be 80 characters or fewer.'
  if (text(input.phone) && phone.length !== 10) {
    errors.phone = 'Enter a 10-digit mobile number, or leave it blank.'
  }
  if (members !== null && (!Number.isInteger(members) || members < 1 || members > 40)) {
    errors.members = 'Crew size must be between 1 and 40.'
  }
  if (!CREW_STATUSES.includes(status)) errors.status = 'Choose a valid crew status.'

  return {
    errors,
    values: { name, ward, lead, phone, members: members ?? 1, status },
  }
}

/** A technician account is created by an administrator, never self-registered. */
export function validateTechnician(input = {}) {
  const errors = {}
  const name = text(input.name)
  const email = text(input.email).toLowerCase()
  const phone = digits(input.phone)
  const password = typeof input.password === 'string' ? input.password : ''

  if (name.length < 2) errors.name = 'Enter the technician\u2019s full name.'
  else if (name.length > 60) errors.name = 'Name must be 60 characters or fewer.'
  if (!isEmail(email)) errors.email = 'Enter a valid email address.'
  if (text(input.phone) && phone.length !== 10) {
    errors.phone = 'Enter a 10-digit mobile number, or leave it blank.'
  }
  if (password.length < 10) errors.password = 'Use at least 10 characters for the first password.'
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.password = 'Use at least one letter and one number.'
  }

  return { errors, values: { name, email, phone, password } }
}
