import mongoose from 'mongoose'

const wardSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, index: true },
    code: { type: String, default: '' },
    zone: { type: String, default: '' },
    councillor: { type: String, default: '' },
    population: { type: Number, default: null },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false },
)

export const Ward = mongoose.models.Ward || mongoose.model('Ward', wardSchema)
