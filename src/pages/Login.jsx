import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowRight, ShieldCheck } from 'lucide-react'
import AuthLayout from '../components/AuthLayout.jsx'
import Field from '../components/Field.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'

export default function Login() {
  const { t } = usePrefs()
  const { login } = useAuth()
  const navigate = useNavigate()

  const [values, setValues] = useState({ email: '', password: '', code: '' })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [needsCode, setNeedsCode] = useState(false)

  const update = (key) => (event) => {
    const { value } = event.target
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setMessage('')
    setErrors({})
    try {
      const user = await login(values.email.trim(), values.password, values.code.trim())
      const destination =
        user.role === 'owner'
          ? '/owner'
          : user.role === 'admin'
            ? '/admin/dashboard'
            : user.role === 'technician'
              ? '/technician'
              : '/dashboard'
      navigate(destination, { replace: true })
    } catch (error) {
      setMessage(error.message)
      setErrors(error.errors || {})
      // A staff account protected with an authenticator app needs its code.
      if (error.data?.twoFactorRequired) setNeedsCode(true)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <h1>{t('auth.loginTitle')}</h1>
      <p>{t('auth.loginSubtitle')}</p>

      {message && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 18 }}>
          {message}
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <Field label={t('common.email')} htmlFor="login-email" error={errors.email} required>
          <input
            id="login-email"
            className={`input${errors.email ? ' has-error' : ''}`}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={values.email}
            onChange={update('email')}
          />
        </Field>

        <Field label={t('common.password')} htmlFor="login-password" error={errors.password} required>
          <input
            id="login-password"
            className={`input${errors.password ? ' has-error' : ''}`}
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={values.password}
            onChange={update('password')}
          />
        </Field>

        {needsCode && (
          <Field
            label="Authenticator code"
            htmlFor="login-code"
            error={errors.code}
            hint="The six-digit code from your authenticator app."
            required
          >
            <input
              id="login-code"
              className={`input${errors.code ? ' has-error' : ''}`}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="123 456"
              value={values.code}
              onChange={update('code')}
            />
          </Field>
        )}

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? t('auth.signingIn') : t('common.signIn')}
          {!submitting && <ArrowRight size={16} />}
        </button>
      </form>

      <p className="auth-switch">
        {t('auth.noAccount')} <Link to="/register">{t('auth.createAccount')}</Link>
      </p>

      <div className="admin-access">
        <strong>
          <ShieldCheck size={14} aria-hidden="true" />
          {t('auth.adminAccessTitle')}
        </strong>
        <div className="admin-access-links">
          <Link to="/admin/login" className="btn btn-outline btn-sm">
            {t('auth.adminPortal')}
          </Link>
          <Link to="/admin/register" className="btn btn-outline btn-sm">
            {t('auth.adminRegisterLink')}
          </Link>
        </div>
        <span className="admin-access-note">
          {t('auth.ownerSetupHint')} <Link to="/admin/setup">{t('auth.ownerSetupLink')}</Link>
        </span>
      </div>

      <div className="demo-hint">
        <strong>{t('auth.demoHint')}</strong>
        <div style={{ marginTop: 6 }}>
          {t('auth.demoCitizen')}: <code>citizen@glowfix.gov.in</code> · <code>Citizen@123</code>
        </div>
      </div>
    </AuthLayout>
  )
}
