/**
 * The one public address of GlowFix. QR codes, copy-link buttons and printed
 * pole stickers must keep working after a deploy, so they never use the current
 * browser origin (no localhost, preview URL or IP address).
 *
 * Set VITE_PUBLIC_APP_URL in the Vercel project for any other domain; otherwise
 * the production address is used, even during local development.
 */
const PRODUCTION_URL = 'https://glowfix.com'

const env = (import.meta && import.meta.env) || {}
const configured = String(env.VITE_PUBLIC_APP_URL || '').trim()

export const PUBLIC_APP_URL = (configured || PRODUCTION_URL).replace(/\/+$/, '')

export const publicUrl = (path = '') => {
  const suffix = String(path || '')
  if (!suffix) return PUBLIC_APP_URL
  return `${PUBLIC_APP_URL}${suffix.startsWith('/') ? suffix : `/${suffix}`}`
}

/** What a printed pole sticker encodes: the report form, pole pre-filled. */
export const poleQrPayload = (code) =>
  publicUrl(`/report?pole=${encodeURIComponent(String(code || '').trim())}`)
