import { useState } from 'react'
import { Link } from 'react-router'
import {
  Bell,
  Globe,
  Lock,
  Palette,
  Smartphone,
  User
} from 'lucide-react'
import QRCodeBadge from '../components/QRCodeBadge.jsx'
import { PUBLIC_APP_URL } from '../lib/appUrl.js'
import { useAuth } from '../context/AuthContext.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { api } from '../lib/api.js'
import { formatDate } from '../lib/format.js'
import { LANGUAGES } from '../i18n.js'
import PageHeader from '../components/PageHeader.jsx'
import Field from '../components/Field.jsx'

const TABS = [
  { id: 'profile', label: 'settings.tabs.profile', icon: User },
  { id: 'appearance', label: 'settings.tabs.appearance', icon: Palette },
  { id: 'notifications', label: 'settings.tabs.notifications', icon: Bell },
  { id: 'language', label: 'settings.tabs.language', icon: Globe },
  { id: 'security', label: 'settings.tabs.security', icon: Lock },
]

const NOTIFICATIONS = [
  {
    key: 'emailUpdates',
    label: 'settings.notif.emailUpdates',
    text: 'settings.notif.emailUpdatesText',
  },
  {
    key: 'smsUpdates',
    label: 'settings.notif.smsUpdates',
    text: 'settings.notif.smsUpdatesText',
  },
  {
    key: 'resolutionAlerts',
    label: 'settings.notif.resolutionAlerts',
    text: 'settings.notif.resolutionAlertsText',
  },
  {
    key: 'weeklyDigest',
    label: 'settings.notif.weeklyDigest',
    text: 'settings.notif.weeklyDigestText',
  },
]

export default function Settings() {
  const { user, updateUser } = useAuth()
  const { t, theme, setTheme, language, setLanguage } = usePrefs()
  const { pushToast } = useToast()

  const [tab, setTab] = useState('profile')
  const [profile, setProfile] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    address: user?.address || '',
  })
  const [profileErrors, setProfileErrors] = useState({})
  const [savingProfile, setSavingProfile] = useState(false)

  const [notifications, setNotifications] = useState(
    user?.settings?.notifications || {
      emailUpdates: true,
      smsUpdates: false,
      resolutionAlerts: true,
      weeklyDigest: false,
    },
  )

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' })
  const [passwordErrors, setPasswordErrors] = useState({})
  const [savingPassword, setSavingPassword] = useState(false)

  const updateProfile = (key) => (event) => {
    const { value } = event.target
    setProfile((current) => ({ ...current, [key]: value }))
    setProfileErrors((current) => ({ ...current, [key]: undefined }))
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    setSavingProfile(true)
    setProfileErrors({})
    try {
      const data = await api('/profile', { method: 'PATCH', body: profile })
      updateUser(data.user)
      pushToast(data.message || t('settings.saved'))
    } catch (error) {
      setProfileErrors(error.errors || {})
      pushToast(error.message, 'error')
    } finally {
      setSavingProfile(false)
    }
  }

  const toggleNotification = async (key) => {
    const previous = notifications
    const next = { ...notifications, [key]: !notifications[key] }
    setNotifications(next)
    try {
      const data = await api('/profile/settings', {
        method: 'PATCH',
        body: { notifications: next },
      })
      updateUser(data.user)
      pushToast(t('settings.saved'))
    } catch (error) {
      setNotifications(previous)
      pushToast(error.message, 'error')
    }
  }

  const changePassword = async (event) => {
    event.preventDefault()
    setSavingPassword(true)
    setPasswordErrors({})
    try {
      const data = await api('/profile/password', { method: 'PATCH', body: passwords })
      setPasswords({ currentPassword: '', newPassword: '' })
      pushToast(data.message || t('settings.passwordChanged'))
    } catch (error) {
      setPasswordErrors(error.errors || {})
      pushToast(error.message, 'error')
    } finally {
      setSavingPassword(false)
    }
  }

  return (
    <>
      <PageHeader title={t('settings.title')} subtitle={t('settings.subtitle')} />

      <div className="settings-layout">
        <nav className="settings-nav" aria-label={t('settings.title')}>
          {TABS.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                className={`settings-tab${tab === item.id ? ' active' : ''}`}
                onClick={() => setTab(item.id)}
                aria-current={tab === item.id}
              >
                <Icon size={17} aria-hidden="true" />
                {t(item.label)}
              </button>
            )
          })}
        </nav>

        <div>
          {tab === 'profile' && (
            <section className="settings-panel">
              <h2>{t('settings.profileTitle')}</h2>
              <p>{t('settings.profileText')}</p>

              <form className="form-grid" onSubmit={saveProfile} noValidate>
                <Field
                  label={t('common.fullName')}
                  htmlFor="settings-name"
                  error={profileErrors.name}
                  required
                >
                  <input
                    id="settings-name"
                    className={`input${profileErrors.name ? ' has-error' : ''}`}
                    value={profile.name}
                    onChange={updateProfile('name')}
                  />
                </Field>

                <Field
                  label={t('common.phone')}
                  htmlFor="settings-phone"
                  error={profileErrors.phone}
                  required
                >
                  <input
                    id="settings-phone"
                    className={`input${profileErrors.phone ? ' has-error' : ''}`}
                    inputMode="numeric"
                    value={profile.phone}
                    onChange={updateProfile('phone')}
                  />
                </Field>

                <div className="span-2">
                  <Field
                    label={t('common.address')}
                    htmlFor="settings-address"
                    error={profileErrors.address}
                    hint={t('common.optional')}
                  >
                    <input
                      id="settings-address"
                      className={`input${profileErrors.address ? ' has-error' : ''}`}
                      value={profile.address}
                      onChange={updateProfile('address')}
                    />
                  </Field>
                </div>

                <div className="span-2">
                  <Field label={t('common.email')} htmlFor="settings-email">
                    <input
                      id="settings-email"
                      className="input"
                      value={user?.email || ''}
                      readOnly
                      disabled
                    />
                  </Field>
                </div>

                <div className="span-2 form-actions">
                  <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                    {savingProfile ? t('common.saving') : t('common.save')}
                  </button>
                </div>
              </form>
            </section>
          )}

          {tab === 'appearance' && (
            <section className="settings-panel">
              <h2>{t('settings.appearanceTitle')}</h2>
              <p>{t('settings.appearanceText')}</p>

              <div className="theme-options">
                <button
                  type="button"
                  className={`theme-option${theme === 'dark' ? ' active' : ''}`}
                  onClick={() => {
                    setTheme('dark')
                    pushToast(t('settings.appearanceSaved'))
                  }}
                >
                  <span className="theme-preview">
                    <span className="tp-side" />
                    <span className="tp-main">
                      <i />
                      <i />
                      <i />
                    </span>
                  </span>
                  <strong>{t('common.dark')}</strong>
                  <span>{t('settings.darkHint')}</span>
                </button>

                <button
                  type="button"
                  className={`theme-option${theme === 'light' ? ' active' : ''}`}
                  onClick={() => {
                    setTheme('light')
                    pushToast(t('settings.appearanceSaved'))
                  }}
                >
                  <span className="theme-preview light">
                    <span className="tp-side" />
                    <span className="tp-main">
                      <i />
                      <i />
                      <i />
                    </span>
                  </span>
                  <strong>{t('common.light')}</strong>
                  <span>{t('settings.lightHint')}</span>
                </button>
              </div>

              <div className="install-cta">
                <span className="install-cta-icon" aria-hidden="true">
                  <Smartphone size={18} />
                </span>
                <div>
                  <strong>Install the GlowFix app</strong>
                  <p>Add GlowFix to your home screen for one-tap reporting.</p>
                </div>
                <Link to="/install" className="btn btn-outline btn-sm">
                  Install app
                </Link>
              </div>

              <div className="qr-section" style={{ marginTop: 24, paddingTop: 24, borderTop: '1px solid var(--line)' }}>
                <h3>{t('settings.qrTitle')}</h3>
                <p>{t('settings.qrSubtitle')}</p>
                <QRCodeBadge
                  url={PUBLIC_APP_URL}
                  size={200}
                  onDownload={() => pushToast('QR code downloaded. Print it or share it — it stays valid after deployment.')}
                  onCopy={() => pushToast('Website link copied to the clipboard.')}
                  onError={(text) => pushToast(text, 'error')}
                />
                <p className="field-hint qr-url" style={{ marginTop: 10 }}>
                  <Globe size={13} aria-hidden="true" /> {PUBLIC_APP_URL}
                </p>
              </div>
            </section>
          )}

          {tab === 'notifications' && (
            <section className="settings-panel">
              <h2>{t('settings.notificationsTitle')}</h2>
              <p>{t('settings.notificationsText')}</p>

              {NOTIFICATIONS.map((item) => (
                <div className="toggle-row" key={item.key}>
                  <div>
                    <strong>{t(item.label)}</strong>
                    <p>{t(item.text)}</p>
                  </div>
                  <button
                    type="button"
                    className="switch"
                    role="switch"
                    aria-checked={Boolean(notifications[item.key])}
                    aria-label={t(item.label)}
                    onClick={() => toggleNotification(item.key)}
                  />
                </div>
              ))}
            </section>
          )}

          {tab === 'language' && (
            <section className="settings-panel">
              <h2>{t('settings.languageTitle')}</h2>
              <p>{t('settings.languageText')}</p>

              <div className="lang-options">
                {LANGUAGES.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    lang={item.code}
                    className={`lang-option${language === item.code ? ' active' : ''}`}
                    onClick={() => {
                      setLanguage(item.code)
                      pushToast(t('settings.languageSaved'))
                    }}
                    aria-pressed={language === item.code}
                  >
                    <strong>{item.native}</strong>
                    <span>{item.name}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {tab === 'security' && (
            <section className="settings-panel">
              <h2>{t('settings.securityTitle')}</h2>
              <p>{t('settings.securityText')}</p>

              <form className="form-grid" onSubmit={changePassword} noValidate>
                <div className="span-2">
                  <Field
                    label={t('settings.currentPassword')}
                    htmlFor="settings-current"
                    error={passwordErrors.currentPassword}
                    required
                  >
                    <input
                      id="settings-current"
                      className={`input${passwordErrors.currentPassword ? ' has-error' : ''}`}
                      type="password"
                      autoComplete="current-password"
                      value={passwords.currentPassword}
                      onChange={(event) => {
                        setPasswords((current) => ({ ...current, currentPassword: event.target.value }))
                        setPasswordErrors((current) => ({ ...current, currentPassword: undefined }))
                      }}
                    />
                  </Field>
                </div>

                <div className="span-2">
                  <Field
                    label={t('settings.newPassword')}
                    htmlFor="settings-new"
                    error={passwordErrors.newPassword}
                    hint={t('settings.passwordHint')}
                    required
                  >
                    <input
                      id="settings-new"
                      className={`input${passwordErrors.newPassword ? ' has-error' : ''}`}
                      type="password"
                      autoComplete="new-password"
                      value={passwords.newPassword}
                      onChange={(event) => {
                        setPasswords((current) => ({ ...current, newPassword: event.target.value }))
                        setPasswordErrors((current) => ({ ...current, newPassword: undefined }))
                      }}
                    />
                  </Field>
                </div>

                <div className="span-2 form-actions">
                  <button type="submit" className="btn btn-primary" disabled={savingPassword}>
                    {savingPassword ? t('common.saving') : t('settings.updatePassword')}
                  </button>
                </div>
              </form>

              <h2 style={{ marginTop: 30 }}>{t('settings.accountInfo')}</h2>
              <div className="account-grid">
                <div className="account-item">
                  <span>{t('common.email')}</span>
                  <strong>{user?.email}</strong>
                </div>
                <div className="account-item">
                  <span>{t('settings.role')}</span>
                  <strong>
                    {user?.role === 'owner'
                      ? 'Owner'
                      : user?.role === 'admin'
                        ? t('common.admin')
                        : t('common.citizen')}
                  </strong>
                </div>
                <div className="account-item">
                  <span>{t('settings.memberSince')}</span>
                  <strong>{formatDate(user?.createdAt, language)}</strong>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  )
}
