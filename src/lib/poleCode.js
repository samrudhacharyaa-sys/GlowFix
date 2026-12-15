/**
 * Reads a pole identity out of a scanned pole sticker.
 *
 * Accepted payloads (all tested):
 *   https://glowfix.com/report?pole=IN-80-0412
 *   https://glowfix.com/pole/IN-80-0412
 *   glowfix:pole:IN-80-0412
 *   IN-80-0412
 *
 * Returns the trimmed pole code, or null for anything else (a website, a plain
 * sentence, an unrelated QR code). The registered code is confirmed against the
 * server before it is used, so an unknown code never fills the form.
 */
const MAX_PAYLOAD = 300
const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,29}$/

export function parsePoleCode(raw) {
  const text = String(raw || '').trim()
  if (!text || text.length > MAX_PAYLOAD) return null

  if (/^https?:\/\//i.test(text)) {
    try {
      const url = new URL(text)
      const fromQuery = url.searchParams.get('pole')
      if (fromQuery && CODE_RE.test(fromQuery.trim())) return fromQuery.trim()
      const match = url.pathname.match(/\/pole\/([^/]+)\/?$/)
      if (match) {
        const fromPath = decodeURIComponent(match[1]).trim()
        if (CODE_RE.test(fromPath)) return fromPath
      }
    } catch {
      return null
    }
    return null
  }

  if (text.toLowerCase().startsWith('glowfix:pole:')) {
    const code = text.slice('glowfix:pole:'.length).trim()
    return CODE_RE.test(code) ? code : null
  }

  return CODE_RE.test(text) ? text : null
}
