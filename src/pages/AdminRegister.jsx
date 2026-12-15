import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowRight, KeyRound, ShieldCheck } from 'lucide-react'
import AuthLayout from '../components/AuthLayout.jsx'
import Field from '../components/Field.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function validate(values) {
  const errors = {}

  if (values.name.trim().length < 2) errors.name = 'Enter the administrator’s full name.'
  if (!EMAIL_RE.test(values.email.trim())) errors.email = 'Enter a valid email address.'
  if (values.password.length < 12) errors.password = 'Use at least 12 characters.'
  else if (!/[a-z]/.test(values.password) || !/[A-Z]/.test(values.password) || !/\d/.test(values.password) || !/[^A-Za-z0-9]/.test(values.password)) {
    errors.password = 'Include upper and lower case letters, a number and a symbol.'
  }
  if (values.confirmPassword !== values.password) errors.confirmPassword = 'Passwords do not match.'
  if (values.inviteCode.trim().length < 16) {
    errors.inviteCode = 'Enter the invite code from your municipal IT administrator.'
  }

  return errors
}

export default function AdminRegister() {
  const { t } = usePrefs()
  const { adminRegister } = useAuth()
  const navigate = useNavigate()

  const [values, setValues] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    inviteCode: '',
  })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const update = (key) => (event) => {
    const { value } = event.target
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const found = validate(values)
    if (Object.keys(found).length) {
      setErrors(found)
      return
    }

    setSubmitting(true)
    setMessage('')
    try {
      await adminRegister({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        confirmPassword: values.confirmPassword,
        inviteCode: values.inviteCode.trim(),
      })
      navigate('/admin', { replace: true })
    } catch (error) {
      setMessage(error.message)
      setErrors(error.errors || {})
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <span className="pill" style={{ marginBottom: 14 }}>
        <ShieldCheck size={13} aria-hidden="true" />
        {t('auth.adminBadge')}
      </span>
      <h1>{t('auth.adminRegisterTitle')}</h1>
      <p>{t('auth.adminRegisterSubtitle')}</p>

      {message && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 18 }}>
          {message}
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <Field label={t('common.fullName')} htmlFor="admin-register-name" error={errors.name} required>
          <input
            id="admin-register-name"
            className={`input${errors.name ? ' has-error' : ''}`}
            autoComplete="name"
            placeholder="Asha Rao"
            value={values.name}
            onChange={update('name')}
          />
        </Field>

        <Field label={t('common.email')} htmlFor="admin-register-email" error={errors.email} required>
          <input
            id="admin-register-email"
            className={`input${errors.email ? ' has-error' : ''}`}
            type="email"
            autoComplete="email"
            placeholder="asha.rao@city.gov.in"
            value={values.email}
            onChange={update('email')}
          />
        </Field>

        <Field
          label={t('common.password')}
          htmlFor="admin-register-password"
          error={errors.password}
          hint={t('auth.adminPasswordHint')}
          required
        >
          <input
            id="admin-register-password"
            className={`input${errors.password ? ' has-error' : ''}`}
            type="password"
            autoComplete="new-password"
            placeholder="••••••••••••"
            value={values.password}
            onChange={update('password')}
          />
        </Field>

        <Field
          label={t('common.confirmPassword')}
          htmlFor="admin-register-confirm"
          error={errors.confirmPassword}
          required
        >
          <input
            id="admin-register-confirm"
            className={`input${errors.confirmPassword ? ' has-error' : ''}`}
            type="password"
            autoComplete="new-password"
            placeholder="••••••••••••"
            value={values.confirmPassword}
            onChange={update('confirmPassword')}
          />
        </Field>

        <Field
          label={t('auth.inviteCode')}
          htmlFor="admin-register-invite"
          error={errors.inviteCode}
          hint={t('auth.inviteCodeHint')}
          required
        >
          <input
            id="admin-register-invite"
            className={`input${errors.inviteCode ? ' has-error' : ''}`}
            autoComplete="off"
            spellCheck="false"
            placeholder="Paste your one-time code"
            value={values.inviteCode}
            onChange={update('inviteCode')}
          />
        </Field>

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? t('auth.adminRegistering') : t('auth.adminRegisterCta')}
          {!submitting && <ArrowRight size={16} />}
        </button>
      </form>

      <p className="auth-note" style={{ marginTop: 14 }}>
        <KeyRound size={14} aria-hidden="true" />
        {t('auth.adminRegisterNote')}
      </p>
      <p className="auth-switch">
        {t('auth.haveAccount')} <Link to="/admin/login">{t('auth.signInLink')}</Link>
      </p>
      <p className="auth-switch">
        {t('auth.ownerSetupHint')} <Link to="/admin/setup">{t('auth.ownerSetupLink')}</Link>
      </p>
    </AuthLayout>
  )
}
