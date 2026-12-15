import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import bcrypt from 'bcryptjs'
import { findUserByEmail, createUser, updateUser } from '../repositories/users.js'
import { loadUser, requireAuth, requireRole, signToken } from '../middleware/auth.js'
import { publicUser } from '../utils/serialize.js'
import {
  isEmail,
  validateAdminPasswordReset,
  validateAdminRegistration,
  validateLogin,
  validateOwnerSetup,
  validateRegistration,
} from '../utils/validate.js'
import { ownerExists, setupOwner } from '../services/owner.js'
import { requestAdminPasswordReset, resetAdminPassword } from '../services/password-resets.js'
import { registerAdminWithInvite } from '../services/admin-accounts.js'
import { generateSecret, otpauthUrl, verifyCode } from '../services/two-factor.js'
import { recordAudit } from '../services/audit.js'
import { HttpError, badRequest, conflict, forbidden, unauthorized } from '../utils/http.js'

const router = Router()

const STAFF_ROLES = ['admin', 'owner', 'technician']

/** 401 with a flag the client uses to reveal the authenticator code field. */
function twoFactorChallenge(message) {
  const error = new HttpError(401, message)
  error.twoFactorRequired = true
  return error
}

async function authenticate(input) {
  const { values, errors } = validateLogin(input)
  if (Object.keys(errors).length) {
    throw new HttpError(400, 'Enter your email and password.', errors)
  }

  const user = await findUserByEmail(values.email)
  const passwordOk = user?.passwordHash
    ? await bcrypt.compare(values.password, user.passwordHash)
    : false
  if (!user || !passwordOk) throw unauthorized('Incorrect email or password.')

  if ((user.status || 'active') !== 'active') {
    throw forbidden('This account has been deactivated. Contact the GlowFix owner.')
  }

  // Administrators, the Owner and technicians can protect their account with a
  // TOTP authenticator. The code is only ever checked on the server.
  if (user.twoFactor?.enabled && user.twoFactor?.secret) {
    const code = String(input.code || '').trim()
    if (!code) throw twoFactorChallenge('Enter the six-digit code from your authenticator app.')
    if (!verifyCode(user.twoFactor.secret, code)) {
      throw twoFactorChallenge('That authenticator code is not valid. Try the current one.')
    }
  }

  return user
}

// Public citizen registration. The role is fixed here, so a caller can never
// ask for administrator or technician access through this endpoint.
router.post('/register', async (req, res) => {
  const { values, errors } = validateRegistration(req.body)
  if (Object.keys(errors).length) {
    throw new HttpError(400, 'Please fix the highlighted fields.', errors)
  }

  const existing = await findUserByEmail(values.email)
  if (existing) {
    throw conflict('An account with this email already exists.', {
      email: 'This email is already registered. Try signing in instead.',
    })
  }

  const passwordHash = await bcrypt.hash(values.password, 10)
  const user = await createUser({
    name: values.name,
    email: values.email,
    phone: values.phone,
    passwordHash,
    role: 'citizen',
    status: 'active',
  })

  res.status(201).json({ token: signToken(user), user: publicUser(user) })
})

// Administrator registration. Requires a valid single-use invite from the
// Owner and is refused once the active-administrator limit is reached.
router.post('/admin/register', async (req, res) => {
  const { values, errors } = validateAdminRegistration(req.body)
  if (Object.keys(errors).length) {
    throw new HttpError(400, 'Please fix the highlighted fields.', errors)
  }

  const user = await registerAdminWithInvite({
    name: values.name,
    email: values.email,
    password: values.password,
    inviteCode: values.inviteCode,
  })

  console.log(`[admin] Administrator account created: ${user.email}`)
  await recordAudit({
    actor: user,
    action: 'admin.created',
    targetType: 'user',
    targetId: user.id,
    targetLabel: user.email,
    details: 'Administrator account registered with an Owner invitation.',
  })

  res.status(201).json({ token: signToken(user), user: publicUser(user) })
})

/* -------------------------------------------------------------------------
 * First-time Owner (Super Admin) setup. Public only while no Owner exists;
 * after the first Owner is created the status route reports false and the
 * setup route refuses every request. The password is chosen by the user and
 * stored only as a bcrypt hash. No default credentials exist.
 * ---------------------------------------------------------------------- */
router.get('/owner/setup-status', async (req, res) => {
  res.json({ setupRequired: !(await ownerExists()) })
})

router.post('/owner/setup', async (req, res) => {
  if (await ownerExists()) {
    throw forbidden('Owner setup is closed because an Owner account already exists. Sign in at /admin/login instead.')
  }

  const { values, errors } = validateOwnerSetup(req.body)
  if (Object.keys(errors).length) {
    throw new HttpError(400, 'Please fix the highlighted fields.', errors)
  }

  const owner = await setupOwner(values)
  console.log(`[owner] First-time Owner account created: ${owner.email}`)
  await recordAudit({
    actor: owner,
    action: 'owner.setup',
    targetType: 'user',
    targetId: owner.id,
    targetLabel: owner.email,
    details: 'First-time Owner account created through the setup page.',
  })

  res.status(201).json({ token: signToken(owner), user: publicUser(owner) })
})

router.post('/login', async (req, res) => {
  const user = await authenticate(req.body)
  res.json({ token: signToken(user), user: publicUser(user) })
})

// Staff sign-in. Used by administrators, the Owner and technicians; the role
// checks on every protected route decide what the session may do.
router.post('/admin/login', async (req, res) => {
  const user = await authenticate(req.body)
  if (!STAFF_ROLES.includes(user.role)) {
    throw forbidden('This account does not have staff access.')
  }

  await recordAudit({
    actor: user,
    action: 'auth.sign-in',
    targetType: 'session',
    targetId: user.id,
    targetLabel: user.email,
    details: `${user.role} signed in to the staff console.`,
  })

  res.json({ token: signToken(user), user: publicUser(user) })
})

/* -------------------------------------------------------------------------
 * Administrator password reset. Neither route reveals whether an account
 * exists, and the token is only ever sent by email and always hashed at rest.
 * ---------------------------------------------------------------------- */

const forgotLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 6,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many password reset requests. Please wait a few minutes.' },
})

const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please wait a few minutes.' },
})

router.post('/admin/forgot-password', forgotLimiter, async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase()
  if (!isEmail(email)) {
    throw new HttpError(400, 'Enter a valid email address.', {
      email: 'Enter a valid email address.',
    })
  }

  await requestAdminPasswordReset(email)

  res.status(202).json({
    message:
      'If an administrator account uses that address, a password reset link has been sent. ' +
      'It works once and expires in 30 minutes.',
  })
})

router.post('/admin/reset-password', resetLimiter, async (req, res) => {
  const { values, errors } = validateAdminPasswordReset(req.body)
  if (Object.keys(errors).length) {
    throw new HttpError(400, 'Please fix the highlighted fields.', errors)
  }

  const result = await resetAdminPassword(values)
  res.json(result)
})

router.get('/me', requireAuth, loadUser, (req, res) => {
  res.json({ user: publicUser(req.user) })
})

/* -------------------------------------------------------------------------
 * Two-factor authentication for administrators and the Owner.
 * The secret is generated on the server and returned exactly once.
 * ---------------------------------------------------------------------- */

router.get('/admin/2fa', requireAuth, loadUser, requireRole('admin', 'owner'), (req, res) => {
  res.json({
    enabled: Boolean(req.user.twoFactor?.enabled),
    setupPending: Boolean(req.user.twoFactor?.pendingSecret),
  })
})

router.post('/admin/2fa/setup', requireAuth, loadUser, requireRole('admin', 'owner'), async (req, res) => {
  if (req.user.twoFactor?.enabled) {
    throw conflict('Two-factor authentication is already on. Turn it off before changing device.')
  }

  const secret = generateSecret()
  await updateUser(req.user.id, {
    twoFactor: { ...(req.user.twoFactor || {}), enabled: false, pendingSecret: secret },
  })

  res.json({
    secret,
    otpauth: otpauthUrl({ secret, email: req.user.email, issuer: 'GlowFix Control Room' }),
    message: 'Add the key to your authenticator app, then confirm with the six-digit code.',
  })
})

router.post('/admin/2fa/enable', requireAuth, loadUser, requireRole('admin', 'owner'), async (req, res) => {
  const secret = req.user.twoFactor?.pendingSecret
  if (!secret) throw badRequest('Start the setup again to get a new authenticator key.')

  const code = String(req.body?.code || '').trim()
  if (!verifyCode(secret, code)) {
    throw badRequest('That code did not match your authenticator.', {
      code: 'Enter the current six-digit code.',
    })
  }

  const updated = await updateUser(req.user.id, {
    twoFactor: {
      enabled: true,
      secret,
      pendingSecret: '',
      enabledAt: new Date().toISOString(),
    },
  })

  await recordAudit({
    actor: req.user,
    action: 'security.2fa.enabled',
    targetType: 'user',
    targetId: req.user.id,
    targetLabel: req.user.email,
    details: 'Two-factor authentication enabled.',
  })

  res.json({
    user: publicUser(updated),
    message: 'Two-factor authentication is on. Staff sign-in now asks for a code.',
  })
})

router.post('/admin/2fa/disable', requireAuth, loadUser, requireRole('admin', 'owner'), async (req, res) => {
  if (!req.user.twoFactor?.enabled) {
    throw badRequest('Two-factor authentication is not on.')
  }

  const password = String(req.body?.password || '')
  const passwordOk = password ? await bcrypt.compare(password, req.user.passwordHash) : false
  if (!passwordOk) {
    throw badRequest('Enter your current password to turn off two-factor authentication.', {
      password: 'That password is incorrect.',
    })
  }

  const code = String(req.body?.code || '').trim()
  if (!verifyCode(req.user.twoFactor.secret, code)) {
    throw badRequest('That authenticator code is not valid.', {
      code: 'Enter the current six-digit code.',
    })
  }

  const updated = await updateUser(req.user.id, {
    twoFactor: { enabled: false, secret: '', pendingSecret: '', enabledAt: null },
  })

  await recordAudit({
    actor: req.user,
    action: 'security.2fa.disabled',
    targetType: 'user',
    targetId: req.user.id,
    targetLabel: req.user.email,
    details: 'Two-factor authentication disabled.',
  })

  res.json({ user: publicUser(updated), message: 'Two-factor authentication is off.' })
})

export default router
