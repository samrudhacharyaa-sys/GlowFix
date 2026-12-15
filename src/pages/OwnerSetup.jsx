import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowRight, Crown, ShieldCheck } from 'lucide-react'
import AuthLayout from '../components/AuthLayout.jsx'
import Field from '../components/Field.jsx'
import { useAuth } from '../context/AuthContext.jsx'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function validate(values) {
  const errors = {}
  if (values.name.trim().length < 2) errors.name = 'Enter your full name.'
  if (!EMAIL_RE.test(values.email.trim())) errors.email = 'Enter a valid email address.'
  if (values.password.length < 12) errors.password = 'Use at least 12 characters.'
  else if (
    !/[a-z]/.test(values.password) ||
    !/[A-Z]/.test(values.password) ||
    !/\d/.test(values.password) ||
    !/[^A-Za-z0-9]/.test(values.password)
  ) {
    errors.password = 'Include upper and lower case letters, a number and a symbol.'
  }
  if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords do not match.'
  }
  return errors
}

/* First-time Owner (Super Admin) setup. The backend accepts this only while
   no Owner account exists; after that the page shows a closed message. */
export default function OwnerSetup() {
  const { ownerSetupStatus, setupOwner } = useAuth()
  const navigate = useNavigate()

  const [checking, setChecking] = useState(true)
  const [setupRequired, setSetupRequired] = useState(false)
  const [values, setValues] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false
    ownerSetupStatus()
      .then((data) => {
        if (!cancelled) setSetupRequired(Boolean(data.setupRequired))
      })
      .catch(() => {
        if (!cancelled) setMessage('Could not check the Owner setup status. Try again in a moment.')
      })
      .finally(() => {
        if (!cancelled) setChecking(false)
      })
    return () => {
      cancelled = true
    }
  }, [ownerSetupStatus])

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
      await setupOwner({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        confirmPassword: values.confirmPassword,
      })
      navigate('/owner', { replace: true })
    } catch (error) {
      setMessage(error.message)
      setErrors(error.errors || {})
      if (error.status === 403) setSetupRequired(false)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <span className="pill" style={{ marginBottom: 14 }}>
        <Crown size={13} aria-hidden="true" />
        First-time setup
      </span>
      <h1>Create the Owner account</h1>
      <p>
        The Owner (Super Admin) manages administrators and invitation codes. Setup works only
        while no Owner exists, and closes permanently after the first Owner is created.
      </p>

      {checking && (
        <p className="muted" style={{ marginTop: 18 }}>
          Checking setup status…
        </p>
      )}

      {!checking && message && (
        <div className="alert alert-error" role="alert" style={{ marginTop: 18 }}>
          {message}
        </div>
      )}

      {!checking && !setupRequired && (
        <>
          <div className="alert alert-info" role="status" style={{ marginTop: 18 }}>
            <ShieldCheck size={17} aria-hidden="true" />
            Owner setup is closed because an Owner account already exists. Sign in with your
            Owner account instead.
          </div>
          <div style={{ marginTop: 18 }}>
            <Link to="/admin/login" className="btn btn-primary btn-block">
              Go to admin login
              <ArrowRight size={16} />
            </Link>
          </div>
        </>
      )}

      {!checking && setupRequired && (
        <form className="auth-form" onSubmit={handleSubmit} noValidate style={{ marginTop: 18 }}>
          <Field label="Full name" htmlFor="owner-name" error={errors.name} required>
            <input
              id="owner-name"
              className={`input${errors.name ? ' has-error' : ''}`}
              autoComplete="name"
              placeholder="Your full name"
              value={values.name}
              onChange={update('name')}
            />
          </Field>

          <Field label="Email address" htmlFor="owner-email" error={errors.email} required>
            <input
              id="owner-email"
              className={`input${errors.email ? ' has-error' : ''}`}
              type="email"
              autoComplete="email"
              placeholder="you@city.gov.in"
              value={values.email}
              onChange={update('email')}
            />
          </Field>

          <Field
            label="Password"
            htmlFor="owner-password"
            error={errors.password}
            hint="At least 12 characters with upper and lower case, a number and a symbol."
            required
          >
            <input
              id="owner-password"
              className={`input${errors.password ? ' has-error' : ''}`}
              type="password"
              autoComplete="new-password"
              placeholder="••••••••••••"
              value={values.password}
              onChange={update('password')}
            />
          </Field>

          <Field
            label="Confirm password"
            htmlFor="owner-confirm"
            error={errors.confirmPassword}
            required
          >
            <input
              id="owner-confirm"
              className={`input${errors.confirmPassword ? ' has-error' : ''}`}
              type="password"
              autoComplete="new-password"
              placeholder="••••••••••••"
              value={values.confirmPassword}
              onChange={update('confirmPassword')}
            />
          </Field>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Creating Owner account…' : 'Create Owner account'}
            {!submitting && <ArrowRight size={16} />}
          </button>
        </form>
      )}

      <p className="auth-switch" style={{ marginTop: 16 }}>
        Already set up? <Link to="/admin/login">Admin login</Link>
      </p>
      <p className="auth-switch">
        <Link to="/">Back to the citizen website</Link>
      </p>
    </AuthLayout>
  )
}
