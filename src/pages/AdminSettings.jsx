import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, KeyRound, Lock, Palette, ShieldCheck, ShieldOff, User, Users } from 'lucide-react'
import { api } from '../lib/api.js'
import { useAuth } from '../context/AuthContext.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { LANGUAGES } from '../i18n.js'
import { formatDate } from '../lib/format.js'
import PageHeader from '../components/PageHeader.jsx'
import Field from '../components/Field.jsx'
import QRCodeBadge from '../components/QRCodeBadge.jsx'

export default function AdminSettings() {
  const { user, updateUser } = useAuth()
  const { t, theme, setTheme, language, setLanguage } = usePrefs()
  const { pushToast } = useToast()

  const [profile, setProfile] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    address: user?.address || '',
  })
  const [profileErrors, setProfileErrors] = useState({})
  const [savingProfile, setSavingProfile] = useState(false)

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' })
  const [passwordErrors, setPasswordErrors] = useState({})
  const [savingPassword, setSavingPassword] = useState(false)

  const [twoFactor, setTwoFactor] = useState({ enabled: Boolean(user?.twoFactorEnabled) })
  const [setup, setSetup] = useState(null)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState('')

  const loadTwoFactor = useCallback(async () => {
    try {
      setTwoFactor(await api('/auth/admin/2fa'))
    } catch {
      /* the account may not have staff access to the security endpoint */
    }
  }, [])

  useEffect(() => {
    loadTwoFactor()
  }, [loadTwoFactor])

  const saveProfile = async (event) => {
    event.preventDefault()
    setSavingProfile(true)
    setProfileErrors({})
    try {
      const data = await api('/profile', { method: 'PATCH', body: profile })
      updateUser(data.user)
      pushToast(data.message || 'Profile updated.')
    } catch (error) {
      setProfileErrors(error.errors || {})
      pushToast(error.message, 'error')
    } finally {
      setSavingProfile(false)
    }
  }

  const changePassword = async (event) => {
    event.preventDefault()
    setSavingPassword(true)
    setPasswordErrors({})
    try {
      const data = await api('/profile/password', { method: 'PATCH', body: passwords })
      setPasswords({ currentPassword: '', newPassword: '' })
      pushToast(data.message || 'Password changed.')
    } catch (error) {
      setPasswordErrors(error.errors || {})
      pushToast(error.message, 'error')
    } finally {
      setSavingPassword(false)
    }
  }

  const startSetup = async () => {
    setBusy('setup')
    try {
      const data = await api('/auth/admin/2fa/setup', { method: 'POST' })
      setSetup(data)
      setCode('')
      pushToast(data.message)
    } catch (error) {
      pushToast(error.message, 'error')
    } finally {
      setBusy('')
    }
  }

  const enableTwoFactor = async (event) => {
    event.preventDefault()
    setBusy('enable')
    try {
      const data = await api('/auth/admin/2fa/enable', { method: 'POST', body: { code } })
      updateUser(data.user)
      setTwoFactor({ enabled: true })
      setSetup(null)
      setCode('')
      pushToast(data.message)
    } catch (error) {
      pushToast(error.message, 'error')
    } finally {
      setBusy('')
    }
  }

  const disableTwoFactor = async (event) => {
    event.preventDefault()
    setBusy('disable')
    try {
      const data = await api('/auth/admin/2fa/disable', {
        method: 'POST',
        body: { password, code },
      })
      updateUser(data.user)
      setTwoFactor({ enabled: false })
      setPassword('')
      setCode('')
      pushToast(data.message)
    } catch (error) {
      pushToast(error.message, 'error')
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Control room"
        title="Settings"
        subtitle="Your staff profile, appearance, password and two-factor authentication."
      />

      {user?.role === 'owner' && (
        <div className="adm-callout" style={{ marginBottom: 18 }}>
          <Users size={17} aria-hidden="true" />
          <div>
            <strong>Manage administrators</strong>
            <span>
              Generate one-time invitation codes, deactivate admins and enforce the 10-seat limit.
            </span>
          </div>
          <Link to="/owner" className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }}>
            Open Owner console
            <ArrowRight size={14} />
          </Link>
        </div>
      )}

      {twoFactor.enabled && (
        <div className="adm-callout" style={{ marginBottom: 18 }}>
          <ShieldCheck size={17} aria-hidden="true" />
          <div>
            <strong>Two-factor authentication is on.</strong>
            <span>Staff sign-in asks for a six-digit code from your authenticator app.</span>
          </div>
        </div>
      )}

      <div className="adm-grid">
        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">
                <User size={15} aria-hidden="true" /> Staff profile
              </h2>
              <p className="card-sub">Shown on the reports you act on.</p>
            </div>
          </div>
          <div className="card-body">
            <form className="adm-form" onSubmit={saveProfile} noValidate>
              <Field label="Full name" htmlFor="adm-name" error={profileErrors.name} required>
                <input
                  id="adm-name"
                  className={`input${profileErrors.name ? ' has-error' : ''}`}
                  value={profile.name}
                  onChange={(event) =>
                    setProfile((current) => ({ ...current, name: event.target.value }))
                  }
                />
              </Field>

              <Field label="Phone" htmlFor="adm-phone" error={profileErrors.phone} required>
                <input
                  id="adm-phone"
                  className={`input${profileErrors.phone ? ' has-error' : ''}`}
                  inputMode="numeric"
                  value={profile.phone}
                  onChange={(event) =>
                    setProfile((current) => ({ ...current, phone: event.target.value }))
                  }
                />
              </Field>

              <Field label="Office address" htmlFor="adm-address" error={profileErrors.address}>
                <input
                  id="adm-address"
                  className="input"
                  value={profile.address}
                  onChange={(event) =>
                    setProfile((current) => ({ ...current, address: event.target.value }))
                  }
                />
              </Field>

              <label className="adm-readonly">
                <span>Email</span>
                <strong>{user?.email}</strong>
              </label>

              <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                {savingProfile ? 'Saving…' : 'Save profile'}
              </button>
            </form>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">
                <Palette size={15} aria-hidden="true" /> Appearance & language
              </h2>
              <p className="card-sub">Saved to this device and to your account.</p>
            </div>
          </div>
          <div className="card-body">
            <div className="adm-toggle-row">
              <div>
                <strong>Dark control room</strong>
                <span>Use the darker map-first palette.</span>
              </div>
              <button
                type="button"
                className="switch"
                role="switch"
                aria-checked={theme === 'dark'}
                aria-label="Dark mode"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              />
            </div>

            <div className="adm-toggle-row">
              <div>
                <strong>Language</strong>
                <span>Your preference is shared with the citizen website.</span>
              </div>
              <select
                className="select"
                value={language}
                onChange={(event) => {
                  setLanguage(event.target.value)
                  pushToast('Language preference saved.')
                }}
              >
                {LANGUAGES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.native}
                  </option>
                ))}
              </select>
            </div>

            <dl className="info-list" style={{ marginTop: 16 }}>
              <div>
                <dt>Role</dt>
                <dd>{user?.role === 'owner' ? 'Owner' : 'Administrator'}</dd>
              </div>
              <div>
                <dt>Account created</dt>
                <dd>{formatDate(user?.createdAt, language)}</dd>
              </div>
            </dl>
          </div>
        </section>
      </div>

      <div className="adm-grid">
        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">
                <Lock size={15} aria-hidden="true" /> Password
              </h2>
              <p className="card-sub">Used with your authenticator code at sign-in.</p>
            </div>
          </div>
          <div className="card-body">
            <form className="adm-form" onSubmit={changePassword} noValidate>
              <Field
                label="Current password"
                htmlFor="adm-current"
                error={passwordErrors.currentPassword}
                required
              >
                <input
                  id="adm-current"
                  className={`input${passwordErrors.currentPassword ? ' has-error' : ''}`}
                  type="password"
                  autoComplete="current-password"
                  value={passwords.currentPassword}
                  onChange={(event) =>
                    setPasswords((current) => ({
                      ...current,
                      currentPassword: event.target.value,
                    }))
                  }
                />
              </Field>

              <Field
                label="New password"
                htmlFor="adm-new"
                error={passwordErrors.newPassword}
                hint="At least 8 characters with a letter and a number."
                required
              >
                <input
                  id="adm-new"
                  className={`input${passwordErrors.newPassword ? ' has-error' : ''}`}
                  type="password"
                  autoComplete="new-password"
                  value={passwords.newPassword}
                  onChange={(event) =>
                    setPasswords((current) => ({ ...current, newPassword: event.target.value }))
                  }
                />
              </Field>

              <button type="submit" className="btn btn-primary" disabled={savingPassword}>
                {savingPassword ? 'Updating…' : 'Update password'}
              </button>
            </form>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">
                <ShieldCheck size={15} aria-hidden="true" /> Two-factor authentication
              </h2>
              <p className="card-sub">
                An extra six-digit code from your authenticator app at every staff sign-in.
              </p>
            </div>
            <span className={`badge badge-${twoFactor.enabled ? 'resolved' : 'pending'}`}>
              <span className="dot" aria-hidden="true" />
              {twoFactor.enabled ? 'On' : 'Off'}
            </span>
          </div>
          <div className="card-body">
            {!twoFactor.enabled && !setup && (
              <>
                <p className="muted">
                  Works with any TOTP app (Google Authenticator, Authy, 1Password). The secret
                  stays on the server and is shown only while you set up.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={startSetup}
                  disabled={busy === 'setup'}
                >
                  <KeyRound size={15} />
                  {busy === 'setup' ? 'Preparing…' : 'Set up two-factor'}
                </button>
              </>
            )}

            {setup && !twoFactor.enabled && (
              <form className="adm-form" onSubmit={enableTwoFactor}>
                <p className="muted">
                  Scan the code or type the key into your authenticator, then confirm below.
                </p>

                <QRCodeBadge url={setup.otpauth} size={180} />

                <label className="adm-readonly">
                  <span>Manual key</span>
                  <code>{setup.secret}</code>
                </label>

                <Field
                  label="Six-digit code"
                  htmlFor="adm-2fa-code"
                  hint="Codes change every 30 seconds."
                  required
                >
                  <input
                    id="adm-2fa-code"
                    className="input"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                  />
                </Field>

                <div className="adm-button-row">
                  <button type="submit" className="btn btn-primary" disabled={busy === 'enable'}>
                    {busy === 'enable' ? 'Turning on…' : 'Turn on two-factor'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => {
                      setSetup(null)
                      setCode('')
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {twoFactor.enabled && (
              <form className="adm-form" onSubmit={disableTwoFactor}>
                <p className="muted">
                  Turn two-factor off with your password and a current authenticator code.
                </p>

                <Field
                  label="Current password"
                  htmlFor="adm-2fa-password"
                  error={passwordErrors.disablePassword}
                  required
                >
                  <input
                    id="adm-2fa-password"
                    className="input"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </Field>

                <Field label="Six-digit code" htmlFor="adm-2fa-off" required>
                  <input
                    id="adm-2fa-off"
                    className="input"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                  />
                </Field>

                <button type="submit" className="btn btn-danger" disabled={busy === 'disable'}>
                  <ShieldOff size={15} />
                  {busy === 'disable' ? 'Turning off…' : 'Turn off two-factor'}
                </button>
              </form>
            )}
          </div>
        </section>
      </div>
    </>
  )
}
