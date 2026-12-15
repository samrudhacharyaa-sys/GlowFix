/**
 * Field technician accounts.
 *
 * Technicians are created by an administrator or the Owner — there is no
 * public technician registration. They can only see and update the jobs
 * assigned to them (see server/routes/technician.js).
 */
import bcrypt from 'bcryptjs'
import {
  createUser,
  deleteUser,
  findUserByEmail,
  findUserById,
  listByRole,
  updateUser,
} from '../repositories/users.js'
import { conflict, notFound } from '../utils/http.js'

export function publicTechnician(user) {
  if (!user) return null
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    status: user.status || 'active',
    createdAt: user.createdAt,
  }
}

export async function listTechnicians() {
  const rows = await listByRole('technician')
  return rows
    .map(publicTechnician)
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')))
}

export async function findTechnician(id) {
  const user = await findUserById(id)
  if (!user || user.role !== 'technician') return null
  if ((user.status || 'active') !== 'active') return null
  return publicTechnician(user)
}

export async function createTechnicianAccount({ name, email, password, phone }) {
  const normalized = String(email || '')
    .trim()
    .toLowerCase()

  if (await findUserByEmail(normalized)) {
    throw conflict('An account with this email already exists.', {
      email: 'This email is already registered.',
    })
  }

  const passwordHash = await bcrypt.hash(password, 10)
  const user = await createUser({
    name,
    email: normalized,
    phone,
    passwordHash,
    role: 'technician',
    status: 'active',
  })

  return publicTechnician(user)
}

export async function setTechnicianStatus(id, status) {
  const user = await findUserById(id)
  if (!user || user.role !== 'technician') {
    throw notFound('That technician account could not be found.')
  }

  const updated = await updateUser(user.id, { status })
  return publicTechnician(updated)
}

export async function removeTechnician(id) {
  const user = await findUserById(id)
  if (!user || user.role !== 'technician') {
    throw notFound('That technician account could not be found.')
  }

  await deleteUser(user.id)
  return publicTechnician(user)
}
