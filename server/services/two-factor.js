/**
 * Time-based one-time passwords (RFC 6238) for administrator accounts.
 *
 * Implemented with Node's crypto module so no extra dependency is needed and
 * the shared secret never leaves the backend: the browser only receives the
 * secret once, while enrolling.
 */
import crypto from 'node:crypto'

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const DIGITS = 6
const PERIOD = 30

export function base32Encode(buffer) {
  let bits = 0
  let value = 0
  let output = ''
  for (const byte of buffer) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      output += ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) output += ALPHABET[(value << (5 - bits)) & 31]
  return output
}

export function base32Decode(input) {
  const clean = String(input || '')
    .toUpperCase()
    .replace(/[^A-Z2-7]/g, '')
  let bits = 0
  let value = 0
  const bytes = []
  for (const char of clean) {
    value = (value << 5) | ALPHABET.indexOf(char)
    bits += 5
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  return Buffer.from(bytes)
}

export const generateSecret = () => base32Encode(crypto.randomBytes(20))

export function otpauthUrl({ secret, email, issuer = 'GlowFix' }) {
  const label = encodeURIComponent(`${issuer}:${email || 'admin'}`)
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: String(DIGITS),
    period: String(PERIOD),
  })
  return `otpauth://totp/${label}?${params.toString()}`
}

function hotp(key, counter) {
  const buffer = Buffer.alloc(8)
  buffer.writeUInt32BE(Math.floor(counter / 0x100000000), 0)
  buffer.writeUInt32BE(counter >>> 0, 4)
  const digest = crypto.createHmac('sha1', key).update(buffer).digest()
  const offset = digest[digest.length - 1] & 0x0f
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    (digest[offset + 1] << 16) |
    (digest[offset + 2] << 8) |
    digest[offset + 3]
  return String(binary % 10 ** DIGITS).padStart(DIGITS, '0')
}

export function generateCode(secret, at = Date.now()) {
  return hotp(base32Decode(secret), Math.floor(at / 1000 / PERIOD))
}

/** Accepts the current code and one step either side of clock drift. */
export function verifyCode(secret, code, window = 1) {
  const clean = String(code || '').replace(/\D/g, '')
  if (!secret || clean.length !== DIGITS) return false
  const key = base32Decode(secret)
  if (!key.length) return false
  const counter = Math.floor(Date.now() / 1000 / PERIOD)
  for (let offset = -window; offset <= window; offset += 1) {
    if (hotp(key, counter + offset) === clean) return true
  }
  return false
}
