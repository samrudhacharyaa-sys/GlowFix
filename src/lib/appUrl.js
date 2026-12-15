/**
 * The one public address of GlowFix. QR codes, copy-link buttons and printed
 * pole stickers must keep working after a deploy, so they never use the current
 * browser origin (no localhost, preview URL or IP address).
 *
 * Set VITE_PUBLIC_APP_URL in the Vercel project for any other domain; otherwise
 * the production Vercel address is used, even during local development.
 */
const PRODUCTION_URL = 'https://glowfix-new.vercel.app'

const env = (import.meta && import.meta.env) || {}

function isLocalHost(host) {
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^169\.254\./.test(host)
  )
}

/** Accepts only a clean http(s) public origin; rejects empty, local and IP values. */
function normalizeBase(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  try {
    const url = new URL(text)
    if (!/^https?:$/.test(url.protocol)) return ''
    if (url.username || url.password) return ''
    if (isLocalHost(url.hostname.toLowerCase())) return ''
    return `${url.origin}${url.pathname.replace(/\/+$/, '')}`
  } catch {
    return ''
  }
}

export const PUBLIC_APP_URL = normalizeBase(env.VITE_PUBLIC_APP_URL) || PRODUCTION_URL

export const APP_ORIGIN = new URL(PUBLIC_APP_URL).origin

export const APP_HOST = new URL(PUBLIC_APP_URL).hostname.toLowerCase()

export const publicUrl = (path = '') => {
  const suffix = String(path || '')
  if (!suffix) return PUBLIC_APP_URL
  return `${PUBLIC_APP_URL}${suffix.startsWith('/') ? suffix : `/${suffix}`}`
}

/** What a printed pole sticker encodes: the report form, pole pre-filled. */
export const poleQrPayload = (code) =>
  publicUrl(`/report?pole=${encodeURIComponent(String(code || '').trim())}`)
