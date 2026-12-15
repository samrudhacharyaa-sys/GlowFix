import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Download,
  ExternalLink,
  Smartphone,
  WifiOff,
} from 'lucide-react'
import Logo from '../components/Logo.jsx'
import { useAuth } from '../context/AuthContext.jsx'

const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true

export default function Install() {
  const { user } = useAuth()
  const [prompt, setPrompt] = useState(null)
  const [installed, setInstalled] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    setInstalled(isStandalone())

    const onPrompt = (event) => {
      event.preventDefault()
      setPrompt(event)
    }
    const onInstalled = () => {
      setInstalled(true)
      setPrompt(null)
      setMessage('GlowFix is installed. Open it from your home screen.')
    }

    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const handleInstall = async () => {
    if (!prompt) return
    prompt.prompt()
    const choice = await prompt.userChoice
    setMessage(
      choice.outcome === 'accepted'
        ? 'Installing GlowFix…'
        : 'Installation dismissed. You can install later from this screen.',
    )
    setPrompt(null)
  }

  const homeTo = user
    ? user.role === 'owner'
      ? '/owner'
      : user.role === 'admin'
        ? '/admin'
        : '/dashboard'
    : '/'

  return (
    <div className="install-page">
      <div className="install-shell">
        <div className="install-top">
          <Logo />
          <Link to={homeTo} className="install-close">
            Open website <ExternalLink size={14} aria-hidden="true" />
          </Link>
        </div>

        <section className="install-hero">
          <img
            className="install-icon"
            src="/icons/icon-192.png"
            alt="GlowFix app icon"
            width="80"
            height="80"
          />
          <span className="install-badge">
            <Smartphone size={13} aria-hidden="true" /> Progressive web app
          </span>
          <h1>Install GlowFix</h1>
          <p>
            Keep street light reporting one tap away. GlowFix installs straight from the
            browser — no app store, no downloads, and it stays up to date automatically.
          </p>

          <div className="install-actions">
            {installed ? (
              <Link to={homeTo} className="btn btn-primary install-btn">
                Open GlowFix <ArrowRight size={16} />
              </Link>
            ) : prompt ? (
              <button type="button" className="btn btn-primary install-btn" onClick={handleInstall}>
                <Download size={16} /> Install app
              </button>
            ) : (
              <Link to={homeTo} className="btn btn-primary install-btn">
                Open website <ArrowRight size={16} />
              </Link>
            )}

            {!installed && (
              <Link to={homeTo} className="btn btn-outline install-btn">
                Continue on the web
              </Link>
            )}
          </div>

          {message && (
            <p className="install-message" role="status">
              <CheckCircle2 size={15} aria-hidden="true" /> {message}
            </p>
          )}

          <div className="install-facts">
            <span>
              <CheckCircle2 size={15} aria-hidden="true" /> Works like a native app
            </span>
            <span>
              <BellRing size={15} aria-hidden="true" /> Live complaint updates
            </span>
            <span>
              <WifiOff size={15} aria-hidden="true" /> Online-first, offline shell
            </span>
          </div>
        </section>

        <section className="install-steps">
          <h2>How to install</h2>
          <ol>
            <li>
              <strong>Android — Chrome</strong>
              <span>Open the browser menu and tap “Install app” or “Add to Home screen”.</span>
            </li>
            <li>
              <strong>iPhone / iPad — Safari</strong>
              <span>Tap the Share button, then choose “Add to Home Screen”.</span>
            </li>
            <li>
              <strong>Desktop — Chrome or Edge</strong>
              <span>Use the install icon in the address bar to add GlowFix to your computer.</span>
            </li>
          </ol>
          <p className="install-note">
            Registration, photo verification and complaint updates always need a connection. The
            installed app keeps a cached shell so it opens instantly and shows the last screens
            you visited while offline.
          </p>
        </section>
      </div>
    </div>
  )
}
