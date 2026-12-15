import bcrypt from 'bcryptjs'
import { config } from '../config.js'
import { createComplaint, updateComplaint } from '../repositories/complaints.js'
import { createUser, findUserByEmail } from '../repositories/users.js'
import { createCrew, createPole, createWard } from '../repositories/directory.js'
import { getStore } from '../db/index.js'

const daysAgo = (days, hour = 10) => {
  const date = new Date()
  date.setDate(date.getDate() - days)
  date.setHours(hour, 0, 0, 0)
  return date.toISOString()
}

export async function ensureAdmin(store) {
  const existing = await findUserByEmail(config.admin.email)
  if (existing) return existing

  const passwordHash = await bcrypt.hash(config.admin.password, 10)
  const admin = await createUser({
    name: config.admin.name,
    email: config.admin.email,
    phone: '08022223333',
    passwordHash,
    role: 'admin',
    address: 'Municipal Corporation, Bengaluru',
  })

  console.log(`[seed] Administrator account created: ${config.admin.email}`)
  return admin
}

const DEMO_CITIZENS = [
  {
    name: 'Priya Sharma',
    email: 'citizen@glowfix.gov.in',
    phone: '9845012345',
    address: '12, 4th Cross, Indiranagar, Bengaluru',
  },
  {
    name: 'Ravi Kumar',
    email: 'ravi.kumar@example.com',
    phone: '9845054321',
    address: '48, 8th Main, Jayanagar, Bengaluru',
  },
  {
    name: 'Ananya Rao',
    email: 'ananya.rao@example.com',
    phone: '9900112233',
    address: '7, Church Street, Shivajinagar, Bengaluru',
  },
]

const DEMO_COMPLAINTS = [
  {
    citizen: 0,
    title: 'Street light outside my gate is completely dark',
    category: 'Light not working',
    address: '12, 4th Cross, Indiranagar',
    landmark: 'Opposite Sony World Signal',
    ward: 'Ward 80 — Indiranagar',
    description:
      'The street light has been off for four nights. The whole stretch is dark and unsafe for pedestrians after 8 pm.',
    status: 'In Progress',
    createdDaysAgo: 3,
    adminNote: 'Lineman assigned. Replacement LED driver ordered, fitting scheduled tomorrow morning.',
    photos: ['/images/demo-fault-1.jpg'],
  },
  {
    citizen: 1,
    title: 'Light flickers all night near the bus stop',
    category: 'Flickering light',
    address: '8th Main Road, Jayanagar 4th Block',
    landmark: 'Beside the BMTC bus stop',
    ward: 'Ward 154 — Jayanagar',
    description:
      'The lamp flickers constantly and makes a buzzing sound. It goes fully dark for a few seconds every minute.',
    status: 'Pending',
    createdDaysAgo: 1,
    photos: ['/images/demo-fault-2.jpg'],
  },
  {
    citizen: 2,
    title: 'Lamp stays on during the day',
    category: 'Day burner (on in daylight)',
    address: 'Church Street, Shivajinagar',
    landmark: 'Near St. Mary\u2019s Basilica',
    ward: 'Ward 110 — Shivajinagar',
    description:
      'This light has been burning since Monday morning. It wastes power and the glare is uncomfortable for shopkeepers.',
    status: 'Resolved',
    createdDaysAgo: 8,
    resolvedDaysAgo: 5,
    adminNote: 'Photocell sensor replaced and timer reset. Verified working on site.',
    photos: ['/images/demo-fault-1.jpg'],
  },
  {
    citizen: 0,
    title: 'Damaged pole leaning over the footpath',
    category: 'Damaged pole or fitting',
    address: '100 Feet Road, Indiranagar',
    landmark: 'Near Toit Brewery junction',
    ward: 'Ward 80 — Indiranagar',
    description:
      'The pole base is cracked and the whole pole leans towards the footpath. The lamp head is hanging loose.',
    status: 'In Progress',
    createdDaysAgo: 5,
    adminNote: 'Structural team inspected. Pole replacement raised as urgent work order.',
    photos: ['/images/demo-fault-2.jpg'],
  },
  {
    citizen: 1,
    title: 'Very dim light, hard to see the road',
    category: 'Dim or weak light',
    address: '30th Cross, Jayanagar 4th T Block',
    landmark: 'Behind BDA Complex',
    ward: 'Ward 154 — Jayanagar',
    description:
      'The light glows faint orange and barely lights the road. Two other lamps on the same line look fine.',
    status: 'Pending',
    createdDaysAgo: 2,
    photos: [],
  },
  {
    citizen: 2,
    title: 'Two lamps dark near the park entrance',
    category: 'Light not working',
    address: 'Coles Park Road, Shivajinagar',
    landmark: 'Park main gate',
    ward: 'Ward 110 — Shivajinagar',
    description:
      'Both lamps at the park entrance are off. Women walking home in the evening have asked for this to be fixed quickly.',
    status: 'Resolved',
    createdDaysAgo: 12,
    resolvedDaysAgo: 9,
    adminNote: 'Feeder fault at the junction box was repaired. Both lamps are working.',
    photos: ['/images/demo-fault-1.jpg'],
  },
  {
    citizen: 0,
    title: 'Street light flickers after rain',
    category: 'Flickering light',
    address: 'Domlur Layout, 2nd Stage',
    landmark: 'Opposite Domlur Club',
    ward: 'Ward 112 — Domlur',
    description:
      'The lamp flickers every time it rains, most likely water entering the fitting. It also trips the line sometimes.',
    status: 'Pending',
    createdDaysAgo: 0,
    photos: ['/images/demo-fault-2.jpg'],
  },
  {
    citizen: 1,
    title: 'Lamp head broken, glass on the road',
    category: 'Damaged pole or fitting',
    address: '24th Main, HSR Layout Sector 2',
    landmark: 'Near HSR BDA Complex',
    ward: 'Ward 174 — HSR Layout',
    description:
      'The glass cover of the lamp is shattered and pieces are lying on the road. The light itself is not coming on.',
    status: 'Resolved',
    createdDaysAgo: 16,
    resolvedDaysAgo: 13,
    adminNote: 'Glass cover and lamp replaced. Road cleared by the sanitation crew.',
    photos: [],
  },
  {
    citizen: 2,
    title: 'Newly installed light not switching on',
    category: 'Other issue',
    address: 'Richmond Road, Richmond Town',
    landmark: 'Near Richmond Circle',
    ward: 'Ward 111 — Richmond Town',
    description:
      'A new pole was installed last week but the lamp has never turned on. Possibly not connected to the feeder yet.',
    status: 'In Progress',
    createdDaysAgo: 6,
    adminNote: 'Connection request sent to BESCOM. Awaiting feeder energisation.',
    photos: ['/images/demo-fault-1.jpg'],
  },
]

export async function seedDemoData(store, { force = false } = {}) {
  const existing = await store.complaints.count()
  if (existing > 0 && !force) return { seeded: false, count: existing }

  if (force) await store.complaints.clear()

  const passwordHash = await bcrypt.hash('Citizen@123', 10)
  const citizens = []

  for (const person of DEMO_CITIZENS) {
    let account = await findUserByEmail(person.email)
    if (!account) {
      account = await createUser({ ...person, passwordHash })
    }
    citizens.push(account)
  }

  for (const [index, demo] of DEMO_COMPLAINTS.entries()) {
    const citizen = citizens[demo.citizen]
    const createdAt = daysAgo(demo.createdDaysAgo, 9 + (demo.citizen % 5))
    const complaint = await createComplaint({
      citizenId: citizen.id,
      citizenName: citizen.name,
      citizenEmail: citizen.email,
      citizenPhone: citizen.phone,
      title: demo.title,
      category: demo.category,
      location: { address: demo.address, landmark: demo.landmark, ward: demo.ward },
      poleNumber: `BLR-${String(1400 + index * 13)}`,
      coordinates: coordinatesFor(demo, index),
      description: demo.description,
      photos: demo.photos,
    })

    await store.complaints.updateById(complaint.id, {
      createdAt,
      updatedAt: createdAt,
      statusHistory: [
        {
          status: 'Pending',
          note: 'Report submitted by the citizen.',
          changedBy: citizen.name,
          changedByRole: 'citizen',
          at: createdAt,
        },
      ],
    })

    if (demo.status !== 'Pending') {
      const inProgressAt = daysAgo(Math.max(demo.createdDaysAgo - 1, 0), 11)
      const history = [
        {
          status: 'Pending',
          note: 'Report submitted by the citizen.',
          changedBy: citizen.name,
          changedByRole: 'citizen',
          at: createdAt,
        },
        {
          status: 'In Progress',
          note: 'Assigned to the ward electrical crew.',
          changedBy: config.admin.name,
          changedByRole: 'admin',
          at: inProgressAt,
        },
      ]

      if (demo.status === 'Resolved') {
        history.push({
          status: 'Resolved',
          note: demo.adminNote || 'Fault repaired and verified on site.',
          changedBy: config.admin.name,
          changedByRole: 'admin',
          at: daysAgo(demo.resolvedDaysAgo ?? 1, 16),
        })
      }

      await updateComplaint(complaint.id, {
        status: demo.status,
        adminNote: demo.adminNote || '',
        resolvedAt: demo.status === 'Resolved' ? daysAgo(demo.resolvedDaysAgo ?? 1, 16) : null,
        statusHistory: history,
      })
    }
  }

  console.log(`[seed] Demo dataset ready: ${DEMO_COMPLAINTS.length} complaints.`)
  return { seeded: true, count: DEMO_COMPLAINTS.length }
}

/**
 * Approximate centres of the demo wards, used to place seeded reports on the
 * control room map. Real coordinates always come from the citizen's device.
 */
const WARD_CENTERS = {
  'Ward 80 — Indiranagar': { lat: 12.9784, lng: 77.6408 },
  'Ward 154 — Jayanagar': { lat: 12.925, lng: 77.5938 },
  'Ward 110 — Shivajinagar': { lat: 12.9825, lng: 77.6075 },
  'Ward 112 — Domlur': { lat: 12.9611, lng: 77.6387 },
  'Ward 174 — HSR Layout': { lat: 12.9121, lng: 77.6446 },
  'Ward 111 — Richmond Town': { lat: 12.9629, lng: 77.6019 },
}

function coordinatesFor(demo, index) {
  const center = WARD_CENTERS[demo.ward] || { lat: 12.9716, lng: 77.5946 }
  return {
    lat: Number((center.lat + ((index % 5) - 2) * 0.0037).toFixed(6)),
    lng: Number((center.lng + ((index % 7) - 3) * 0.0043).toFixed(6)),
  }
}

const DEMO_WARDS = [
  { name: 'Ward 80 — Indiranagar', code: 'W80', zone: 'East', councillor: 'S. Menon', population: 92000 },
  { name: 'Ward 154 — Jayanagar', code: 'W154', zone: 'South', councillor: 'R. Iyer', population: 104000 },
  { name: 'Ward 110 — Shivajinagar', code: 'W110', zone: 'Central', councillor: 'A. Khan', population: 76000 },
  { name: 'Ward 112 — Domlur', code: 'W112', zone: 'East', councillor: 'P. Nair', population: 58000 },
  { name: 'Ward 174 — HSR Layout', code: 'W174', zone: 'South East', councillor: 'M. Gowda', population: 112000 },
  { name: 'Ward 111 — Richmond Town', code: 'W111', zone: 'Central', councillor: 'L. D\u2019Souza', population: 64000 },
]

const DEMO_CREWS = [
  { name: 'Indiranagar electrical crew', ward: 'Ward 80 — Indiranagar', lead: 'Ramesh Babu', phone: '9845011001', members: 5, status: 'On assignment' },
  { name: 'Jayanagar electrical crew', ward: 'Ward 154 — Jayanagar', lead: 'Vinod Shetty', phone: '9845011002', members: 4, status: 'Available' },
  { name: 'Shivajinagar electrical crew', ward: 'Ward 110 — Shivajinagar', lead: 'Imran Pasha', phone: '9845011003', members: 4, status: 'On assignment' },
  { name: 'Domlur electrical crew', ward: 'Ward 112 — Domlur', lead: 'Girish Rao', phone: '9845011004', members: 3, status: 'Available' },
  { name: 'HSR Layout electrical crew', ward: 'Ward 174 — HSR Layout', lead: 'Sunil Kumar', phone: '9845011005', members: 6, status: 'On assignment' },
  { name: 'Richmond Town electrical crew', ward: 'Ward 111 — Richmond Town', lead: 'Deepa Rao', phone: '9845011006', members: 3, status: 'Available' },
]

const DEMO_POLES = [
  { code: 'IN-80-0412', ward: 'Ward 80 — Indiranagar', street: '4th Cross, Indiranagar', lat: 12.9787, lng: 77.6411, status: 'Faulty', notes: 'Lamp reported dark.' },
  { code: 'IN-80-0455', ward: 'Ward 80 — Indiranagar', street: '100 Feet Road', lat: 12.9762, lng: 77.6395, status: 'Under repair', notes: 'Driver replacement scheduled.' },
  { code: 'JN-154-0221', ward: 'Ward 154 — Jayanagar', street: '8th Main Road', lat: 12.9252, lng: 77.5941, status: 'Faulty', notes: 'Flickers at night.' },
  { code: 'JN-154-0310', ward: 'Ward 154 — Jayanagar', street: '30th Cross', lat: 12.9231, lng: 77.5877, status: 'Working' },
  { code: 'SV-110-0087', ward: 'Ward 110 — Shivajinagar', street: 'Church Street', lat: 12.9828, lng: 77.6078, status: 'Working' },
  { code: 'SV-110-0102', ward: 'Ward 110 — Shivajinagar', street: 'Coles Park Road', lat: 12.9841, lng: 77.6072, status: 'Faulty', notes: 'Both park entrance lamps dark.' },
  { code: 'DM-112-0019', ward: 'Ward 112 — Domlur', street: 'Domlur Layout, 2nd Stage', lat: 12.9614, lng: 77.639, status: 'Working' },
  { code: 'DM-112-0042', ward: 'Ward 112 — Domlur', street: 'Old Airport Road', lat: 12.9602, lng: 77.6411, status: 'Under repair' },
  { code: 'HS-174-0233', ward: 'Ward 174 — HSR Layout', street: '24th Main, Sector 2', lat: 12.9124, lng: 77.6449, status: 'Faulty', notes: 'Glass cover reported broken.' },
  { code: 'HS-174-0260', ward: 'Ward 174 — HSR Layout', street: '27th Main, Sector 1', lat: 12.9148, lng: 77.6468, status: 'Working' },
  { code: 'RT-111-0064', ward: 'Ward 111 — Richmond Town', street: 'Richmond Road', lat: 12.9632, lng: 77.6022, status: 'Working' },
  { code: 'RT-111-0071', ward: 'Ward 111 — Richmond Town', street: 'Richmond Circle', lat: 12.9609, lng: 77.6011, status: 'Working' },
]

/**
 * Seeds the street light directory (wards, crews, poles) only when each
 * collection is still empty, so existing records are never touched.
 */
export async function ensureDirectory() {
  const store = getStore()

  if ((await store.wards.count()) === 0) {
    for (const ward of DEMO_WARDS) await createWard(ward)
  }
  if ((await store.crews.count()) === 0) {
    for (const crew of DEMO_CREWS) await createCrew(crew)
  }
  if ((await store.poles.count()) === 0) {
    for (const pole of DEMO_POLES) await createPole(pole)
  }
}
