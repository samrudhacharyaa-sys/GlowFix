import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { loadUser, requireAuth } from '../middleware/auth.js'
import { findUserById, updateUser } from '../repositories/users.js'
import { normalizeSettings, publicUser } from '../utils/serialize.js'
import { HttpError, badRequest, unauthorized } from '../utils/http.js'
import { validatePasswordChange, validateProfile } from '../utils/validate.js'

const router = Router()

router.use(requireAuth, loadUser)

router.get('/', (req, res) => {
  res.json({ user: publicUser(req.user) })
})

router.patch('/', async (req, res) => {
  const { values, errors } = validateProfile(req.body)
  if (Object.keys(errors).length) {
    throw new HttpError(400, 'Please fix the highlighted fields.', errors)
  }

  const updated = await updateUser(req.user.id, values)
  res.json({ user: publicUser(updated), message: 'Profile updated.' })
})

router.patch('/password', async (req, res) => {
  const { values, errors } = validatePasswordChange(req.body)
  if (Object.keys(errors).length) {
    throw new HttpError(400, 'Please fix the highlighted fields.', errors)
  }

  const fresh = await findUserById(req.user.id)
  if (!fresh) throw unauthorized('This account is no longer available.')

  const ok = await bcrypt.compare(values.currentPassword, fresh.passwordHash)
  if (!ok) {
    throw badRequest('Your current password is incorrect.', { currentPassword: 'That password is incorrect.' })
  }

  const passwordHash = await bcrypt.hash(values.newPassword, 10)
  await updateUser(req.user.id, { passwordHash })
  res.json({ message: 'Password changed successfully.' })
})

router.patch('/settings', async (req, res) => {
  const current = normalizeSettings(req.user.settings)
  const next = normalizeSettings({
    ...current,
    theme: ['dark', 'light'].includes(req.body?.theme) ? req.body.theme : current.theme,
    language: ['en', 'kn', 'hi', 'ta', 'te', 'ja', 'ko', 'es'].includes(req.body?.language)
      ? req.body.language
      : current.language,
    notifications: {
      ...current.notifications,
      ...Object.fromEntries(
        Object.entries(req.body?.notifications || {})
          .filter(([key]) => key in current.notifications)
          .map(([key, value]) => [key, Boolean(value)]),
      ),
    },
  })

  const updated = await updateUser(req.user.id, { settings: next })
  res.json({ user: publicUser(updated), message: 'Preferences saved.' })
})

export default router
