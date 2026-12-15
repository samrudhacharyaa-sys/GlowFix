import mongoose from 'mongoose'

const auditLogSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    at: { type: String, required: true, index: true },
    actorId: { type: String, default: '' },
    actorName: { type: String, default: '' },
    actorRole: { type: String, enum: ['admin', 'owner', 'technician', 'citizen'], default: 'admin' },
    action: { type: String, required: true, index: true },
    targetType: { type: String, default: '', index: true },
    targetId: { type: String, default: '', index: true },
    targetLabel: { type: String, default: '' },
    details: { type: String, default: '' },
  },
  { versionKey: false },
)

export const AuditLog =
  mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema)
