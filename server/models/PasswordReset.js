import mongoose from 'mongoose'

/**
 * A single-use administrator password reset. The plaintext token is only ever
 * inside the email that is sent; this record keeps its SHA-256 hash.
 */
const passwordResetSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true, index: true },
    createdAt: { type: String, required: true },
    expiresAt: { type: String, required: true },
    usedAt: { type: String, default: null },
  },
  { versionKey: false },
)

export const PasswordReset =
  mongoose.models.PasswordReset || mongoose.model('PasswordReset', passwordResetSchema)
