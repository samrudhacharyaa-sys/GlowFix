import mongoose from 'mongoose'

const poleSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    code: { type: String, required: true, index: true },
    ward: { type: String, default: '', index: true },
    street: { type: String, default: '' },
    address: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Working', 'Faulty', 'Under repair', 'Retired'],
      default: 'Working',
      index: true,
    },
    lat: { type: Number, default: null },
    lng: { type: Number, default: null },
    notes: { type: String, default: '' },
    lastInspectedAt: { type: String, default: null },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false },
)

export const Pole = mongoose.models.Pole || mongoose.model('Pole', poleSchema)
