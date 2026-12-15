import 'dotenv/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const bool = (value, fallback) =>
  value === undefined ? fallback : !/^(false|0|no|off)$/i.test(String(value).trim())

/* One CLIENT_ORIGIN value or a comma-separated list, e.g.
   https://glow-fix.vercel.app,https://glowfix.com,https://www.glowfix.com */
const clientOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean)

/* Render must reach the server on every interface (0.0.0.0). In production a
   loopback HOST (127.0.0.1, localhost, ::1) is ignored so the port scan never
   fails with "No open ports detected on 0.0.0.0". */
const configuredHost = (process.env.HOST || '').trim()
const isLoopbackHost = /^(localhost|127\.0\.0\.1|::1)$/i.test(configuredHost)
const isProduction = process.env.NODE_ENV === 'production'
const host = configuredHost && !(isProduction && isLoopbackHost) ? configuredHost : '0.0.0.0'

export const config = {
  host,
  port: Number(process.env.PORT) > 0 ? Number(process.env.PORT) : 5050,
  jwtSecret: process.env.JWT_SECRET || 'glowfix-local-development-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  mongoUri: (process.env.MONGODB_URI || '').trim(),
  clientOrigin: clientOrigins[0] || 'http://localhost:5173',
  clientOrigins,
  // Absolute public address used in emails and printed QR codes. CLIENT_ORIGIN is
  // the CORS allowlist, so a list there never leaks into a link.
  publicAppUrl: (process.env.PUBLIC_APP_URL || clientOrigins[0] || 'https://glowfix-new.vercel.app').replace(
    /\/+$/,
    '',
  ),
  uploadDir: path.resolve(rootDir, process.env.UPLOAD_DIR || 'server/uploads'),
  dataFile: path.resolve(rootDir, process.env.DATA_FILE || 'server/data/glowfix.json'),
  adminInviteFile: path.resolve(rootDir, process.env.ADMIN_INVITE_FILE || 'server/data/admin-invites.json'),
  adminBootstrapFile: path.resolve(
    rootDir,
    process.env.ADMIN_BOOTSTRAP_FILE || 'server/data/admin-bootstrap.txt',
  ),
  ownerCredentialsFile: path.resolve(
    rootDir,
    process.env.OWNER_CREDENTIALS_FILE || 'server/data/owner-credentials.txt',
  ),
  seedDemo: bool(process.env.SEED_DEMO, true),
  seedDemoAdmin: bool(process.env.SEED_DEMO_ADMIN, true),
  maxActiveAdmins: Number(process.env.MAX_ACTIVE_ADMINS) > 0 ? Number(process.env.MAX_ACTIVE_ADMINS) : 10,
  maxUploadBytes: 5 * 1024 * 1024,
  maxPhotos: 3,
  visionEnabled: bool(process.env.VISION_ENABLED, true),
  visionModel: process.env.VISION_MODEL || 'Xenova/clip-vit-base-patch32',
  visionCacheDir: process.env.VISION_CACHE_DIR || 'server/models',
  admin: {
    name: process.env.ADMIN_NAME || 'Municipal Administrator',
    email: (process.env.ADMIN_EMAIL || 'admin@glowfix.gov.in').trim().toLowerCase(),
    password: process.env.ADMIN_PASSWORD || 'Admin@12345',
  },
  owner: {
    name: process.env.OWNER_NAME || 'GlowFix Owner',
    email: (process.env.OWNER_EMAIL || 'owner@glowfix.gov.in').trim().toLowerCase(),
    // When empty, the first boot generates a random password and writes it to
    // ownerCredentialsFile (mode 0600). It is never logged or served over HTTP.
    password: process.env.OWNER_PASSWORD || '',
  },
}

if (!process.env.JWT_SECRET) {
  console.warn('[config] JWT_SECRET is not set — using the development default. Set it before deploying.')
}
