import mongoose from 'mongoose'

const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: ['Pending', 'In Progress', 'Resolved'], required: true },
    note: { type: String, default: '' },
    changedBy: { type: String, default: '' },
    changedByRole: { type: String, enum: ['citizen', 'admin'], default: 'admin' },
    at: { type: String, required: true },
  },
  { _id: false },
)

const internalNoteSchema = new mongoose.Schema(
  {
    note: { type: String, required: true },
    by: { type: String, default: '' },
    role: { type: String, enum: ['admin', 'owner', 'technician'], default: 'admin' },
    at: { type: String, required: true },
  },
  { _id: false },
)

const reviewSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['pending', 'verified', 'rejected', 'duplicate'],
      default: 'pending',
    },
    reason: { type: String, default: '' },
    by: { type: String, default: '' },
    at: { type: String, default: null },
  },
  { _id: false },
)

const assignmentSchema = new mongoose.Schema(
  {
    crewId: { type: String, default: '' },
    crewName: { type: String, default: '' },
    technicianId: { type: String, default: '' },
    technicianName: { type: String, default: '' },
    assignedBy: { type: String, default: '' },
    at: { type: String, default: null },
  },
  { _id: false },
)

const repairSchema = new mongoose.Schema(
  {
    progress: { type: Number, default: 0, min: 0, max: 100 },
    cost: { type: Number, default: null },
    partsUsed: { type: String, default: '' },
    notes: { type: String, default: '' },
    photos: { type: [String], default: [] },
    completedAt: { type: String, default: null },
    updatedBy: { type: String, default: '' },
  },
  { _id: false },
)

const complaintSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    reference: { type: String, required: true, unique: true, index: true },
    citizenId: { type: String, required: true, index: true },
    citizenName: { type: String, required: true },
    citizenEmail: { type: String, default: '' },
    citizenPhone: { type: String, default: '' },
    title: { type: String, required: true },
    category: { type: String, required: true },
    location: {
      address: { type: String, required: true },
      landmark: { type: String, default: '' },
      ward: { type: String, default: '' },
      street: { type: String, default: '' },
    },
    description: { type: String, required: true },
    photos: { type: [String], default: [] },
    poleNumber: { type: String, default: '' },
    coordinates: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    status: { type: String, enum: ['Pending', 'In Progress', 'Resolved'], default: 'Pending', index: true },
    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      default: 'Medium',
      index: true,
    },
    targetRepairDate: { type: String, default: null },
    adminNote: { type: String, default: '' },
    statusHistory: { type: [historySchema], default: [] },
    review: { type: reviewSchema, default: () => ({}) },
    assignment: { type: assignmentSchema, default: () => ({}) },
    repair: { type: repairSchema, default: () => ({}) },
    internalNotes: { type: [internalNoteSchema], default: [] },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
    resolvedAt: { type: String, default: null },
  },
  { versionKey: false },
)

export const Complaint = mongoose.models.Complaint || mongoose.model('Complaint', complaintSchema)
