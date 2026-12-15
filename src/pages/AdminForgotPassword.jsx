import { useState } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, KeyRound, MailCheck, ShieldCheck } from 'lucide-react'
import Field from '../components/Field.jsx'
import { api } from '../lib/api.js'

/* Step one of the staff password reset. The server always answers the same
   way, so this page cannot be used to discover which emails have accounts. */
export default function AdminForgotPassword() {
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setErrors({})
    setMessage('')
    try {
      const data = await api('/auth/admin/forgot-password', {
        method: 'POST',
        body: { email: email.trim() },
      })
      setSent(true)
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
        <h1>Administrator password reset</h1>
        <p>
          Enter the email of your existing municipal account. Only administrators and the
          Super Admin can reset a password this way — no new account is ever created.
        </p>

        <ul className="access-list">
          <li>
            <MailCheck size={16} aria-hidden="true" />
            The single-use link is sent to the registered email and expires in 30 minutes.
          </li>
          <li>
            <ShieldCheck size={16} aria-hidden="true" />
            Your role, account and email stay exactly as they are.
          </li>
          <li>
            <ShieldCheck size={16} aria-hidden="true" />
            After the reset, every existing session is signed out.
          </li>
        </ul>

        <Link to="/admin/login" className="access-public">
          <ArrowLeft size={14} aria-hidden="true" /> Back to staff sign-in
        </Link>
      </section>

      <section className="access-panel">
        <span className="pill">
          <ShieldCheck size={13} aria-hidden="true" />
          Staff password reset
        </span>
        <h2>Forgot your password?</h2>
        <p className="access-sub">
          We will email a reset link if an administrator account uses that address.
        </p>

        {sent ? (
          <>
            <div className="alert alert-success" role="status">
              {message}
            </div>
            <p className="auth-switch">
              The link works once. If it does not arrive, ask the GlowFix Super Admin to run
              the backend recovery command.
            </p>
            <p className="auth-switch">
              <Link to="/admin/login">Back to staff sign-in</Link>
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
              <Field label="Administrator email" htmlFor="forgot-email" error={errors.email} required>
                <input
                  id="forgot-email"
                  className={`input${errors.email ? ' has-error' : ''}`}
                  type="email"
                  autoComplete="email"
                  placeholder="admin@glowfix.gov.in"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value)
                    setErrors((current) => ({ ...current, email: undefined }))
                    setMessage('')
                  }}
                />
              </Field>

              <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
                {submitting ? 'Sending…' : 'Email me a reset link'}
              </button>
            </form>

            <p className="auth-switch" style={{ marginTop: 16 }}>
              Remembered it? <Link to="/admin/login">Sign in to the control room</Link>
            </p>
          </>
        )}
      </section>
    </div>
  )
}
