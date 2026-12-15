import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowRight } from 'lucide-react'
import AuthLayout from '../components/AuthLayout.jsx'
import Field from '../components/Field.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function validate(values) {
  const errors = {}
  const phone = values.phone.replace(/\D/g, '')

  if (values.name.trim().length < 2) errors.name = 'Enter your full name.'
  if (!EMAIL_RE.test(values.email.trim())) errors.email = 'Enter a valid email address.'
  if (phone.length !== 10) errors.phone = 'Enter a 10-digit mobile number.'
  if (values.password.length < 8) errors.password = 'Password must be at least 8 characters.'
  else if (!/[A-Za-z]/.test(values.password) || !/\d/.test(values.password)) {
    errors.password = 'Use at least one letter and one number.'
  }
  if (values.confirmPassword !== values.password) errors.confirmPassword = 'Passwords do not match.'

  return errors
}

export default function Register() {
  const { t } = usePrefs()
  const { register } = useAuth()
  const navigate = useNavigate()

  const [values, setValues] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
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
      await register({
        name: values.name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        password: values.password,
        confirmPassword: values.confirmPassword,
      })
      navigate('/dashboard', { replace: true })
    } catch (error) {
      setMessage(error.message)
      setErrors(error.errors || {})
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <h1>{t('auth.registerTitle')}</h1>
      <p>{t('auth.registerSubtitle')}</p>

      {message && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 18 }}>
          {message}
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <Field label={t('common.fullName')} htmlFor="register-name" error={errors.name} required>
          <input
            id="register-name"
            className={`input${errors.name ? ' has-error' : ''}`}
            autoComplete="name"
            placeholder="Ravi Kumar"
            value={values.name}
            onChange={update('name')}
          />
        </Field>

        <Field label={t('common.email')} htmlFor="register-email" error={errors.email} required>
          <input
            id="register-email"
            className={`input${errors.email ? ' has-error' : ''}`}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={values.email}
            onChange={update('email')}
          />
        </Field>

        <Field label={t('common.phone')} htmlFor="register-phone" error={errors.phone} required>
          <input
            id="register-phone"
            className={`input${errors.phone ? ' has-error' : ''}`}
            inputMode="numeric"
            autoComplete="tel"
            placeholder="9876543210"
            value={values.phone}
            onChange={update('phone')}
          />
        </Field>

        <Field
          label={t('common.password')}
          htmlFor="register-password"
          error={errors.password}
          hint={t('settings.passwordHint')}
          required
        >
          <input
            id="register-password"
            className={`input${errors.password ? ' has-error' : ''}`}
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            value={values.password}
            onChange={update('password')}
          />
        </Field>

        <Field
          label={t('common.confirmPassword')}
          htmlFor="register-confirm"
          error={errors.confirmPassword}
          required
        >
          <input
            id="register-confirm"
            className={`input${errors.confirmPassword ? ' has-error' : ''}`}
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            value={values.confirmPassword}
            onChange={update('confirmPassword')}
          />
        </Field>

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? t('auth.creating') : t('auth.createAccount')}
          {!submitting && <ArrowRight size={16} />}
        </button>
      </form>

      <p className="auth-switch">
        {t('auth.haveAccount')} <Link to="/login">{t('auth.signInLink')}</Link>
      </p>
      <p className="auth-note">{t('auth.terms')}</p>
    </AuthLayout>
  )
}
