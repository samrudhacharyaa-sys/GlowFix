import mongoose from 'mongoose'

const crewSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    ward: { type: String, default: '', index: true },
    lead: { type: String, default: '' },
    phone: { type: String, default: '' },
    members: { type: Number, default: 1 },
    status: {
      type: String,
      enum: ['Available', 'On assignment', 'On leave'],
      default: 'Available',
      index: true,
    },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false },
)

export const Crew = mongoose.models.Crew || mongoose.model('Crew', crewSchema)
