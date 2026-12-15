import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { findUserById } from '../repositories/users.js'
import { forbidden, unauthorized } from '../utils/http.js'

export const STAFF_ROLES = ['owner', 'admin']

export function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      name: user.name,
      // Session version: a password reset increments it and revokes old JWTs.
      ver: Number(user.tokenVersion) || 0,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn },
  )
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''

  if (!token) return next(unauthorized())

  try {
    req.auth = jwt.verify(token, config.jwtSecret)
    return next()
  } catch {
    return next(unauthorized('Your session has expired. Please sign in again.'))
  }
}

export async function loadUser(req, res, next) {
  try {
    const user = await findUserById(req.auth.sub)
    if (!user) return next(unauthorized('This account is no longer available.'))
    if ((user.status || 'active') !== 'active') {
      return next(forbidden('This account has been deactivated. Contact the GlowFix owner.'))
    }

    // Tokens issued before a password reset carry an older version and stop
    // working; a token without a version is treated as the first one.
    const tokenVersion = Number.isFinite(Number(req.auth.ver)) ? Number(req.auth.ver) : 0
    if (tokenVersion !== (Number(user.tokenVersion) || 0)) {
      return next(unauthorized('Your session ended after a password change. Sign in again.'))
    }

    req.user = user
    return next()
  } catch (error) {
    return next(error)
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(unauthorized())
    if (!roles.includes(req.user.role)) {
      const needsStaff = roles.some((role) => STAFF_ROLES.includes(role))
      return next(forbidden(needsStaff ? 'Administrator access is required.' : 'You do not have access to that.'))
    }
    return next()
  }
}
