import mongoose from 'mongoose'

const settingsSchema = new mongoose.Schema(
  {
    theme: { type: String, enum: ['dark', 'light'], default: 'dark' },
    language: { type: String, enum: ['en', 'kn'], default: 'en' },
    notifications: {
      emailUpdates: { type: Boolean, default: true },
      smsUpdates: { type: Boolean, default: false },
      resolutionAlerts: { type: Boolean, default: true },
      weeklyDigest: { type: Boolean, default: false },
    },
  },
  { _id: false },
)

const userSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true },
    phone: { type: String, default: '' },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['citizen', 'admin', 'owner', 'technician'],
      default: 'citizen',
      index: true,
    },
    status: { type: String, enum: ['active', 'deactivated'], default: 'active', index: true },
    address: { type: String, default: '' },
    // Every session token carries this version; a password reset bumps it, which
    // invalidates all previously issued sessions without a session table.
    tokenVersion: { type: Number, default: 0 },
    passwordChangedAt: { type: String, default: null },
    settings: { type: settingsSchema, default: () => ({}) },
    // TOTP secret for administrators. Never serialized to a citizen session;
    // the plaintext secret is only returned once, while enrolling.
    twoFactor: {
      enabled: { type: Boolean, default: false },
      secret: { type: String, default: '' },
      pendingSecret: { type: String, default: '' },
      enabledAt: { type: String, default: null },
    },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false },
)

export const User = mongoose.models.User || mongoose.model('User', userSchema)
