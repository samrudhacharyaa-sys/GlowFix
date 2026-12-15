/**
 * MongoDB adapter (Mongoose). Documents keep an application-generated string
 * `id` so the rest of the codebase never has to care which store is active.
 */
import mongoose from 'mongoose'
import { User } from '../models/User.js'
import { Complaint } from '../models/Complaint.js'
import { Pole } from '../models/Pole.js'
import { Ward } from '../models/Ward.js'
import { Crew } from '../models/Crew.js'
import { AuditLog } from '../models/AuditLog.js'
import { PasswordReset } from '../models/PasswordReset.js'

const clean = (doc) => {
  if (!doc) return null
  const plain = { ...doc }
  delete plain._id
  delete plain.__v
  return plain
}

function collection(model) {
  return {
    async insert(doc) {
      const created = await model.create(doc)
      return clean(created.toObject())
    },
    async findById(id) {
      return clean(await model.findOne({ id }).lean())
    },
    async findOne(query = {}) {
      return clean(await model.findOne(query).lean())
    },
    async find(query = {}) {
      const docs = await model.find(query).lean()
      return docs.map(clean)
    },
    async updateById(id, patch) {
      return clean(await model.findOneAndUpdate({ id }, patch, { new: true }).lean())
    },
    async deleteById(id) {
      const result = await model.deleteOne({ id })
      return result.deletedCount > 0
    },
    async count(query = {}) {
      return model.countDocuments(query)
    },
    async clear() {
      await model.deleteMany({})
    },
  }
}

export async function connectMongo(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 })
  await Promise.all([
    User.init(),
    Complaint.init(),
    Pole.init(),
    Ward.init(),
    Crew.init(),
    AuditLog.init(),
    PasswordReset.init(),
  ])
  return {
    kind: 'mongo',
    users: collection(User),
    complaints: collection(Complaint),
    poles: collection(Pole),
    wards: collection(Ward),
    crews: collection(Crew),
    audit: collection(AuditLog),
    passwordResets: collection(PasswordReset),
    async close() {
      await mongoose.disconnect()
    },
  }
}
