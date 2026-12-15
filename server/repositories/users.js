import { getStore } from '../db/index.js'
import { defaultSettings } from '../utils/serialize.js'

const now = () => new Date().toISOString()

// Roles that can never be requested by a caller: `createUser` only honours a
// role that the server itself decided on, and there is exactly one owner.
const ALLOWED_ROLES = ['citizen', 'admin', 'owner', 'technician']

export async function findUserByEmail(email) {
  return getStore().users.findOne({ email: String(email || '').trim().toLowerCase() })
}

export async function findUserById(id) {
  return getStore().users.findById(id)
}

export async function createUser(data) {
  const timestamp = now()
  if (data.role && !ALLOWED_ROLES.includes(data.role)) {
    throw new Error(`Refusing to create an account with an unknown role: ${data.role}`)
  }
  return getStore().users.insert({
    id: crypto.randomUUID(),
    role: 'citizen',
    phone: '',
    address: '',
    settings: defaultSettings(),
    createdAt: timestamp,
    updatedAt: timestamp,
    ...data,
    email: String(data.email || '').trim().toLowerCase(),
    role: data.role || 'citizen',
  })
}

export async function updateUser(id, patch) {
  return getStore().users.updateById(id, { ...patch, updatedAt: now() })
}

export async function deleteUser(id) {
  return getStore().users.deleteById(id)
}

export async function countUsers(query = {}) {
  return getStore().users.count(query)
}

export async function listByRole(role) {
  return getStore().users.find({ role })
}

export async function countOwners() {
  return getStore().users.count({ role: 'owner' })
}

export async function listCitizens() {
  return getStore().users.find({ role: 'citizen' })
}
