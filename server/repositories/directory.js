/**
 * Street light directory: wards, repair crews and physical poles.
 *
 * These records back the admin control room (assignment drop-downs, pole
 * management and the map) and are only exposed through /api/admin.
 */
import { getStore } from '../db/index.js'

const now = () => new Date().toISOString()
const lower = (value) => String(value || '').trim().toLowerCase()
const byName = (a, b) => lower(a.name).localeCompare(lower(b.name))
const byCode = (a, b) => lower(a.code).localeCompare(lower(b.code))

export async function listWards() {
  const rows = await getStore().wards.find({})
  return rows.sort(byName)
}

export async function findWard(id) {
  return getStore().wards.findById(id)
}

export async function createWard(data) {
  const timestamp = now()
  return getStore().wards.insert({
    id: crypto.randomUUID(),
    zone: '',
    councillor: '',
    population: null,
    ...data,
    createdAt: timestamp,
    updatedAt: timestamp,
  })
}

export async function updateWard(id, patch) {
  return getStore().wards.updateById(id, { ...patch, updatedAt: now() })
}

export async function deleteWard(id) {
  return getStore().wards.deleteById(id)
}

export async function listCrews({ ward = '', status = '', q = '' } = {}) {
  const needle = lower(q)
  const rows = await getStore().crews.find({})
  return rows
    .filter((crew) => {
      if (ward && lower(crew.ward) !== lower(ward)) return false
      if (status && crew.status !== status) return false
      if (needle && !`${crew.name} ${crew.lead} ${crew.ward} ${crew.phone}`.toLowerCase().includes(needle)) {
        return false
      }
      return true
    })
    .sort(byName)
}

export async function findCrew(id) {
  return getStore().crews.findById(id)
}

export async function createCrew(data) {
  const timestamp = now()
  return getStore().crews.insert({
    id: crypto.randomUUID(),
    ward: '',
    lead: '',
    phone: '',
    members: 1,
    status: 'Available',
    ...data,
    createdAt: timestamp,
    updatedAt: timestamp,
  })
}

export async function updateCrew(id, patch) {
  return getStore().crews.updateById(id, { ...patch, updatedAt: now() })
}

export async function deleteCrew(id) {
  return getStore().crews.deleteById(id)
}

export async function countCrewsByWard(ward) {
  const rows = await getStore().crews.find({})
  return rows.filter((crew) => lower(crew.ward) === lower(ward)).length
}

export async function listPoles({ ward = '', status = '', q = '' } = {}) {
  const needle = lower(q)
  const rows = await getStore().poles.find({})
  return rows
    .filter((pole) => {
      if (ward && lower(pole.ward) !== lower(ward)) return false
      if (status && pole.status !== status) return false
      if (
        needle &&
        !`${pole.code} ${pole.ward} ${pole.street} ${pole.address} ${pole.notes}`
          .toLowerCase()
          .includes(needle)
      ) {
        return false
      }
      return true
    })
    .sort(byCode)
}

export async function findPole(id) {
  return getStore().poles.findById(id)
}

export async function findPoleByCode(code) {
  return getStore().poles.findOne({ code: String(code || '').trim() })
}

export async function createPole(data) {
  const timestamp = now()
  return getStore().poles.insert({
    id: crypto.randomUUID(),
    ward: '',
    street: '',
    address: '',
    status: 'Working',
    lat: null,
    lng: null,
    notes: '',
    lastInspectedAt: null,
    ...data,
    createdAt: timestamp,
    updatedAt: timestamp,
  })
}

export async function updatePole(id, patch) {
  return getStore().poles.updateById(id, { ...patch, updatedAt: now() })
}

export async function deletePole(id) {
  return getStore().poles.deleteById(id)
}

export async function countPolesByWard(ward) {
  const rows = await getStore().poles.find({})
  return rows.filter((pole) => lower(pole.ward) === lower(ward)).length
}
