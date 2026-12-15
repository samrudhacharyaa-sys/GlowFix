import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowRight, ClipboardList, KeyRound, ShieldCheck, Wrench } from 'lucide-react'
import Field from '../components/Field.jsx'
import { useAuth } from '../context/AuthContext.jsx'

/* Separate staff entrance for the private control room. It is not linked
   from the citizen navigation, and the backend refuses citizen accounts. */
export default function AdminLogin() {
  const { adminLogin } = useAuth()
  const navigate = useNavigate()

  const [values, setValues] = useState({ email: '', password: '', code: '' })
  const [needsCode, setNeedsCode] = useState(false)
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
    setSubmitting(true)
    setMessage('')
    setErrors({})
    try {
      const user = await adminLogin(
        values.email.trim(),
        values.password,
        values.code.trim(),
      )
      navigate(
        user.role === 'owner'
          ? '/owner'
          : user.role === 'technician'
            ? '/technician'
            : '/admin/dashboard',
        { replace: true },
      )
    } catch (error) {
      setMessage(error.message)
      setErrors(error.errors || {})
      if (error.data?.twoFactorRequired) setNeedsCode(true)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="access-screen">
      <section className="access-info">
        <span className="access-mark" aria-hidden="true">
          <Wrench size={20} />
        </span>
        <h1>GlowFix control room</h1>
        <p>
          Restricted municipal workspace for street light operations. Complaints, crews,
          poles and repair records for the whole city.
        </p>

        <ul className="access-list">
          <li>
            <ShieldCheck size={16} aria-hidden="true" />
            Every request is checked on the server — citizen accounts cannot open it.
          </li>
          <li>
            <ClipboardList size={16} aria-hidden="true" />
            Verify, assign and record repairs with a full audit trail.
          </li>
          <li>
            <KeyRound size={16} aria-hidden="true" />
            Two-factor authentication is available for every administrator.
          </li>
        </ul>

        <Link to="/" className="access-public">
          ← Back to the citizen website
        </Link>
      </section>

      <section className="access-panel">
        <span className="pill">
          <ShieldCheck size={13} aria-hidden="true" />
          Staff sign-in
        </span>
        <h2>Administrator access</h2>
        <p className="access-sub">
          Use your municipal account. New administrators need a one-time invite code from the
          Owner.
        </p>

        {message && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
            {message}
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <Field label="Email" htmlFor="admin-email" error={errors.email} required>
            <input
              id="admin-email"
              className={`input${errors.email ? ' has-error' : ''}`}
              type="email"
              autoComplete="email"
              placeholder="admin@glowfix.gov.in"
              value={values.email}
              onChange={update('email')}
            />
          </Field>

          <Field label="Password" htmlFor="admin-password" error={errors.password} required>
            <input
              id="admin-password"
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
              htmlFor="admin-code"
              error={errors.code}
              hint="The six-digit code from your authenticator app."
              required
            >
              <input
                id="admin-code"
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
            {submitting ? 'Signing in…' : 'Sign in to control room'}
            {!submitting && <ArrowRight size={16} />}
          </button>
        </form>

        <p className="auth-switch" style={{ marginTop: 16 }}>
          Forgot your password? <Link to="/admin/forgot-password">Reset it securely</Link>
        </p>
        <p className="auth-switch">
          New administrator? <Link to="/admin/register">Register with an invite code</Link>
        </p>
        <p className="auth-switch">
          First-time setup? <Link to="/admin/setup">Create the Owner account</Link>
        </p>
        <p className="auth-switch">
          A citizen? <Link to="/login">Sign in to the public website</Link>
        </p>
      </section>
    </div>
  )
}
