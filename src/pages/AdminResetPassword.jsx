import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { ArrowRight, KeyRound, ShieldCheck } from 'lucide-react'
import Field from '../components/Field.jsx'
import { api } from '../lib/api.js'

/* Step two: the new password. The token comes from the email link, is checked
   on the server, works once and expires after 30 minutes. */
export default function AdminResetPassword() {
  const { search } = useLocation()
  const token = new URLSearchParams(search).get('token') || ''

  const [values, setValues] = useState({ password: '', confirmPassword: '' })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const update = (key) => (event) => {
    const { value } = event.target
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
    setMessage('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setErrors({})
    setMessage('')
    try {
      const data = await api('/auth/admin/reset-password', {
        method: 'POST',
        body: { token, ...values },
      })
      setDone(true)
      setMessage(data.message)
    } catch (error) {
      setMessage(error.message)
      setErrors(error.errors || {})
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="access-screen">
      <section className="access-info">
        <span className="access-mark" aria-hidden="true">
          <KeyRound size={20} />
        </span>
        <h1>Choose a new password</h1>
        <p>
          This page is only reached from the single-use link emailed to your administrator
          address. It keeps your account, email and role unchanged.
        </p>

        <ul className="access-list">
          <li>
            <ShieldCheck size={16} aria-hidden="true" />
            At least 12 characters with upper and lower case, a number and a symbol.
          </li>
          <li>
            <ShieldCheck size={16} aria-hidden="true" />
            The new password is hashed with bcrypt before it is stored.
          </li>
          <li>
            <ShieldCheck size={16} aria-hidden="true" />
            Every existing session is signed out once the password changes.
          </li>
        </ul>

        <Link to="/admin/login" className="access-public">
          <ArrowRight size={14} aria-hidden="true" /> Staff sign-in
        </Link>
      </section>

      <section className="access-panel">
        <span className="pill">
          <ShieldCheck size={13} aria-hidden="true" />
          Staff password reset
        </span>
        <h2>Set a new password</h2>
        <p className="access-sub">The link can be used once and expires 30 minutes after it was requested.</p>

        {!token && (
          <div className="alert alert-error" role="alert">
            This link is missing its reset token. Open the link from the reset email, or request
            a new one from the Admin Login page.
          </div>
        )}

        {done ? (
          <>
            <div className="alert alert-success" role="status">
              {message}
            </div>
            <p className="auth-switch">
              <Link to="/admin/login">Sign in with the new password</Link>
            </p>
          </>
        ) : (
          <>
            {message && (
              <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
                {message}
              </div>
            )}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              <Field
                label="New password"
                htmlFor="reset-password"
                error={errors.password}
                hint="At least 12 characters, with upper and lower case, a number and a symbol."
                required
              >
                <input
                  id="reset-password"
                  className={`input${errors.password ? ' has-error' : ''}`}
                  type="password"
                  autoComplete="new-password"
                  placeholder="••••••••••••"
                  value={values.password}
                  onChange={update('password')}
                />
              </Field>

              <Field
                label="Confirm new password"
                htmlFor="reset-confirm"
                error={errors.confirmPassword}
                required
              >
                <input
                  id="reset-confirm"
                  className={`input${errors.confirmPassword ? ' has-error' : ''}`}
                  type="password"
                  autoComplete="new-password"
                  placeholder="••••••••••••"
                  value={values.confirmPassword}
                  onChange={update('confirmPassword')}
                />
              </Field>

              {errors.token && (
                <div className="alert alert-error" role="alert">
                  {errors.token}
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary btn-block"
                disabled={submitting || !token}
              >
                {submitting ? 'Updating…' : 'Update password'}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  )
}
