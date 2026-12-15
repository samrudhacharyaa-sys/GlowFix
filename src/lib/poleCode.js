/**
 * Reads the value of a scanned QR code and turns it into a safe GlowFix link.
 *
 * Accepted payloads:
 *   https://glow-fix.vercel.app/report?pole=IN-80-0412   (current pole sticker)
 *   https://glow-fix.vercel.app/                         (website QR code)
 *   https://glowfix.com/report?pole=IN-80-0412           (older stickers, re-pointed)
 *   https://glow-fix.vercel.app/pole/IN-80-0412
 *   glowfix:pole:IN-80-0412
 *   IN-80-0412                                           (plain pole number)
 *
 * Any http(s) URL on a GlowFix or Vercel project host is accepted and always
 * re-pointed at the configured PUBLIC_APP_URL, so an outdated domain still opens
 * the live site. Other websites, javascript: links and plain text are rejected.
 */
import { APP_HOST, APP_ORIGIN, PUBLIC_APP_URL, poleQrPayload } from './appUrl.js'

const MAX_PAYLOAD = 300
// Pole codes printed on stickers, e.g. IN-80-0412.
const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,29}$/
// A plain code typed without a URL must contain a digit, so random words fail.
const PLAIN_CODE_RE = /^(?=.*\d)[A-Za-z0-9][A-Za-z0-9._/-]{3,29}$/
const VERCEL_HOST_RE = /^glow-fix(?:-[a-z0-9-]+)?\.vercel\.app$/i

const TRUSTED_HOSTS = new Set([
  APP_HOST,
  new URL(APP_ORIGIN).hostname.toLowerCase(),
  'glow-fix.vercel.app',
  'glowfix.com',
  'www.glowfix.com',
  'localhost',
  '127.0.0.1',
])

export function isTrustedGlowFixHost(hostname) {
  const host = String(hostname || '').toLowerCase()
  return TRUSTED_HOSTS.has(host) || VERCEL_HOST_RE.test(host)
}

function poleCodeFromUrl(url) {
  const fromQuery = url.searchParams.get('pole')
  if (fromQuery) {
    const code = fromQuery.trim()
    if (CODE_RE.test(code)) return code
  }
  const match = url.pathname.match(/\/pole\/([^/]+)\/?$/)
  if (match) {
    try {
      const fromPath = decodeURIComponent(match[1]).trim()
      if (CODE_RE.test(fromPath)) return fromPath
    } catch {
      return null
    }
  }
  return null
}

/**
 * Parses raw QR text.
 * Returns { valid: true, kind: 'pole' | 'url', url, poleCode } or
 * { valid: false, reason } where reason is one of:
 *   'empty' | 'too_long' | 'bad_url' | 'other_site' | 'not_glowfix'
 */
export function parseQrPayload(raw) {
  const text = String(raw || '').trim()
  if (!text) return { valid: false, reason: 'empty' }
  if (text.length > MAX_PAYLOAD) return { valid: false, reason: 'too_long' }

  if (/^[a-z][a-z0-9+.-]*:/i.test(text) && !/^https?:\/\//i.test(text)) {
    if (text.toLowerCase().startsWith('glowfix:pole:')) {
      const code = text.slice('glowfix:pole:'.length).trim()
      if (!CODE_RE.test(code)) return { valid: false, reason: 'not_glowfix' }
      return { valid: true, kind: 'pole', url: poleQrPayload(code), poleCode: code }
    }
    return { valid: false, reason: 'bad_url' }
  }

  if (/^https?:\/\//i.test(text)) {
    let url
    try {
      url = new URL(text)
    } catch {
      return { valid: false, reason: 'bad_url' }
    }
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) {
      return { valid: false, reason: 'bad_url' }
    }
    if (!isTrustedGlowFixHost(url.hostname)) {
      return { valid: false, reason: 'other_site' }
    }

    // Always use the configured public address, not the host written in the QR.
    const base = new URL(PUBLIC_APP_URL)
    const path = url.pathname && url.pathname.startsWith('/') ? url.pathname : '/'
    const target = new URL(`${path}${url.search}${url.hash}`, base.origin).toString()
    const poleCode = poleCodeFromUrl(url)

    return {
      valid: true,
      kind: poleCode ? 'pole' : 'url',
      url: target,
      poleCode: poleCode || null,
    }
  }

  if (PLAIN_CODE_RE.test(text)) {
    return { valid: true, kind: 'pole', url: poleQrPayload(text), poleCode: text }
  }

  return { valid: false, reason: 'not_glowfix' }
}

/** Returns the trimmed pole code from a scanned payload, or null. */
export function parsePoleCode(raw) {
  const parsed = parseQrPayload(raw)
  return parsed.valid && parsed.poleCode ? parsed.poleCode : null
}
