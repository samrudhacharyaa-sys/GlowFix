import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowRight,
  Camera,
  ClipboardList,
  Clock,
  Languages,
  Lightbulb,
  Mail,
  MapPin,
  Menu,
  Moon,
  Phone,
  Plus,
  ShieldCheck,
  Sun,
  TrendingUp,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'
import { api } from '../lib/api.js'
import LanguageMenu from '../components/LanguageMenu.jsx'
import Logo from '../components/Logo.jsx'

const EMPTY_STATS = { total: 0, resolved: 0, avgResolutionHours: 0, citizens: 0 }

export default function Landing() {
  const { user } = useAuth()
  const { t, theme, toggleTheme } = usePrefs()
  const [stats, setStats] = useState(EMPTY_STATS)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    api('/public/stats')
      .then((data) => {
        if (!cancelled) setStats({ ...EMPTY_STATS, ...data })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  /* This is the public citizen website, so every call to action stays inside
     the citizen pages. Signed-in staff are redirected to their own workspace
     by ProtectedRoute — no administrative route is linked from here. */
  const reportTo = user ? '/report' : '/register'
  const trackTo = user ? '/complaints' : '/login'
  const homeTo = '/dashboard'

  const steps = [
    { icon: MapPin, title: 'landing.step1Title', text: 'landing.step1Text' },
    { icon: Camera, title: 'landing.step2Title', text: 'landing.step2Text' },
    { icon: ClipboardList, title: 'landing.step3Title', text: 'landing.step3Text' },
  ]

  const features = [
    { icon: Zap, title: 'landing.feat1Title', text: 'landing.feat1Text' },
    { icon: TrendingUp, title: 'landing.feat2Title', text: 'landing.feat2Text' },
    { icon: ShieldCheck, title: 'landing.feat3Title', text: 'landing.feat3Text' },
    { icon: Languages, title: 'landing.feat4Title', text: 'landing.feat4Text' },
  ]

  const flow = [
    { icon: Lightbulb, title: 'landing.flowPending', text: 'landing.flowPendingText' },
    { icon: Wrench, title: 'landing.flowProgress', text: 'landing.flowProgressText' },
    { icon: Zap, title: 'landing.flowResolved', text: 'landing.flowResolvedText' },
  ]

  const faqs = [1, 2, 3, 4, 5].map((index) => ({
    q: `landing.faq${index}Q`,
    a: `landing.faq${index}A`,
  }))

  const contacts = [
    { icon: Mail, label: 'landing.contactEmail', value: 'streetlights@glowfix.gov.in', href: 'mailto:streetlights@glowfix.gov.in' },
    { icon: Phone, label: 'landing.contactPhone', value: '080 2222 1080', href: 'tel:+918022221080' },
    { icon: MapPin, label: 'landing.contactAddress', value: 'landing.contactAddressValue' },
    { icon: Clock, label: 'landing.contactHours', value: 'landing.contactHoursValue' },
  ]

  return (
    <div className="site">
      <header className="site-header">
        <div className="site-header-inner">
          <Logo />
          <nav className="site-nav" aria-label={t('common.menu')}>
            <a href="#how">{t('landing.howTitle')}</a>
            <a href="#why">{t('landing.whyTitle')}</a>
            <a href="#impact">{t('landing.impactTitle')}</a>
            <a href="#faq">{t('landing.faqTitle')}</a>
            <a href="#contact">{t('landing.contactTitle')}</a>
          </nav>

          <div className="site-actions">
            <LanguageMenu />
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              title={theme === 'dark' ? t('common.light') : t('common.dark')}
              aria-label={theme === 'dark' ? t('common.light') : t('common.dark')}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            {user ? (
              <Link to={homeTo} className="btn btn-primary btn-sm">
                {t('nav.dashboard')}
                <ArrowRight size={15} />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline btn-sm">
                  {t('common.signIn')}
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  {t('common.register')}
                </Link>
              </>
            )}

            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              onClick={() => setMenuOpen((value) => !value)}
              aria-label={menuOpen ? t('common.close') : t('common.menu')}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="mobile-menu">
            <a href="#how" onClick={() => setMenuOpen(false)}>
              {t('landing.howTitle')}
            </a>
            <a href="#why" onClick={() => setMenuOpen(false)}>
              {t('landing.whyTitle')}
            </a>
            <a href="#impact" onClick={() => setMenuOpen(false)}>
              {t('landing.impactTitle')}
            </a>
            <a href="#faq" onClick={() => setMenuOpen(false)}>
              {t('landing.faqTitle')}
            </a>
            <a href="#contact" onClick={() => setMenuOpen(false)}>
              {t('landing.contactTitle')}
            </a>
            {user ? (
              <Link to={homeTo}>{t('nav.dashboard')}</Link>
            ) : (
              <>
                <Link to="/login">{t('common.signIn')}</Link>
                <Link to="/register">{t('common.register')}</Link>
              </>
            )}
          </div>
        )}
      </header>

      <section className="hero">
        <div className="reveal">
          <span className="eyebrow">
            <Lightbulb size={14} aria-hidden="true" />
            {t('landing.eyebrow')}
          </span>
          <h1>{t('landing.heroTitle')}</h1>
          <p className="hero-tagline">{t('app.tagline')}</p>
          <p className="lead">{t('landing.heroText')}</p>

          <div className="hero-cta">
            <Link to={reportTo} className="btn btn-primary">
              {t('landing.ctaReport')}
              <ArrowRight size={16} />
            </Link>
            <Link to={trackTo} className="btn btn-outline">
              {t('landing.ctaTrack')}
            </Link>
          </div>

          <div className="hero-trust">
            <div className="hero-avatars" aria-hidden="true">
              <span>RK</span>
              <span>AR</span>
              <span>SM</span>
            </div>
            <span>{t('landing.trust')}</span>
          </div>
        </div>

        <div className="hero-visual reveal-2">
          <div className="hero-frame">
            <img src="/images/hero-street.jpg" alt={t('landing.heroTitle')} />
            <div className="hero-frame-caption">
              <div>
                <strong>{t('app.department')}</strong>
                <span>{t('app.tagline')}</span>
              </div>
              <span className="live-dot">{t('landing.liveNow')}</span>
            </div>
          </div>

          <div className="floating-card">
            <span className="fc-icon" aria-hidden="true">
              <Zap size={19} />
            </span>
            <div>
              <strong>{stats.resolved}</strong>
              <span>{t('landing.resolvedThisMonth')}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section impact-section" id="impact">
        <div className="section-head">
          <span className="eyebrow">
            <TrendingUp size={14} aria-hidden="true" />
            {t('landing.liveNow')}
          </span>
          <h2>{t('landing.impactTitle')}</h2>
          <p>{t('landing.impactText')}</p>
        </div>

        <div className="stat-band" aria-label={t('landing.liveNow')}>
          <div className="stat-band-inner">
            <div className="stat-band-item">
              <strong>{stats.total}</strong>
              <span>{t('landing.statReported')}</span>
            </div>
            <div className="stat-band-item">
              <strong>{stats.resolved}</strong>
              <span>{t('landing.statResolved')}</span>
            </div>
            <div className="stat-band-item">
              <strong>
                {stats.avgResolutionHours || 0}
                <span className="unit">{t('landing.hours')}</span>
              </strong>
              <span>{t('landing.statAvg')}</span>
            </div>
            <div className="stat-band-item">
              <strong>{stats.citizens}</strong>
              <span>{t('landing.statCitizens')}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="how">
        <div className="section-head">
          <span className="eyebrow">{t('landing.ctaHow')}</span>
          <h2>{t('landing.howTitle')}</h2>
          <p>{t('landing.howText')}</p>
        </div>
        <div className="steps">
          {steps.map((step, index) => {
            const Icon = step.icon
            return (
              <article className="step-card" key={step.title}>
                <span className="step-num" aria-hidden="true">
                  0{index + 1}
                </span>
                <span className="step-icon" aria-hidden="true">
                  <Icon size={21} />
                </span>
                <h3>{t(step.title)}</h3>
                <p>{t(step.text)}</p>
              </article>
            )
          })}
        </div>
      </section>

      <section className="section" id="why">
        <div className="section-head">
          <span className="eyebrow">{t('landing.featuresTitle')}</span>
          <h2>{t('landing.whyTitle')}</h2>
          <p>{t('landing.whyText')}</p>
        </div>
        <div className="feature-grid">
          {features.map((feature) => {
            const Icon = feature.icon
            return (
              <article className="feature-card" key={feature.title}>
                <span className="fc-icon" aria-hidden="true">
                  <Icon size={20} />
                </span>
                <div>
                  <h3>{t(feature.title)}</h3>
                  <p>{t(feature.text)}</p>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <section className="section" id="flow">
        <div className="section-head">
          <span className="eyebrow">{t('common.status')}</span>
          <h2>{t('landing.flowTitle')}</h2>
        </div>
        <div className="flow-band">
          {flow.map((item) => {
            const Icon = item.icon
            return (
              <div className="flow-step" key={item.title}>
                <span className="fs-dot" aria-hidden="true">
                  <Icon size={17} />
                </span>
                <div>
                  <strong>{t(item.title)}</strong>
                  <span>{t(item.text)}</span>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section className="section" id="faq">
        <div className="section-head">
          <span className="eyebrow">{t('app.name')}</span>
          <h2>{t('landing.faqTitle')}</h2>
          <p>{t('landing.faqText')}</p>
        </div>

        <div className="faq-list">
          {faqs.map((faq) => (
            <details className="faq-item" key={faq.q}>
              <summary>
                <span>{t(faq.q)}</span>
                <Plus size={18} className="faq-icon" aria-hidden="true" />
              </summary>
              <p>{t(faq.a)}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="section" id="contact">
        <div className="contact-card">
          <div className="section-head">
            <span className="eyebrow">{t('app.department')}</span>
            <h2>{t('landing.contactTitle')}</h2>
            <p>{t('landing.contactText')}</p>
          </div>

          <div className="contact-list">
            {contacts.map((item) => {
              const Icon = item.icon
              const value = item.value.startsWith('landing.') ? t(item.value) : item.value
              const content = (
                <>
                  <span className="contact-icon" aria-hidden="true">
                    <Icon size={17} />
                  </span>
                  <span className="contact-item-text">
                    <span className="contact-label">{t(item.label)}</span>
                    <strong>{value}</strong>
                  </span>
                </>
              )
              return item.href ? (
                <a className="contact-item" key={item.label} href={item.href}>
                  {content}
                </a>
              ) : (
                <div className="contact-item" key={item.label}>
                  {content}
                </div>
              )
            })}
          </div>

          <p className="contact-note">{t('landing.contactNote')}</p>
        </div>
      </section>

      <section className="cta-band">
        <h2>{t('landing.ctaTitle')}</h2>
        <p>{t('landing.ctaText')}</p>
        <Link to={reportTo} className="btn btn-primary">
          {t('landing.ctaReport')}
          <ArrowRight size={16} />
        </Link>
      </section>

      <footer className="site-footer">
        <div style={{ maxWidth: 320 }}>
          <Logo />
          <p style={{ marginTop: 12 }}>{t('landing.footerText')}</p>
        </div>
        <div className="footer-links">
          <div className="footer-col">
            <strong>{t('landing.forCitizens')}</strong>
            <Link to="/register">{t('common.register')}</Link>
            <Link to="/login">{t('common.signIn')}</Link>
            <Link to="/report">{t('landing.ctaReport')}</Link>
            <Link to="/complaints">{t('nav.myComplaints')}</Link>
            <Link to="/install">Install app</Link>
          </div>
          <div className="footer-col">
            <strong>{t('landing.forAdmins')}</strong>
            <Link to="/admin/login">{t('auth.adminPortal')}</Link>
            <Link to="/admin/register">{t('auth.adminRegisterLink')}</Link>
            <Link to="/admin/setup">{t('auth.ownerSetupLink')}</Link>
          </div>
          <div className="footer-col">
            <strong>{t('app.name')}</strong>
            <span className="footer-fact">
              <Users size={13} aria-hidden="true" />
              {stats.citizens} {t('landing.statCitizens')}
            </span>
            <span className="footer-fact">
              <Wrench size={13} aria-hidden="true" />
              {t('app.department')}
            </span>
          </div>
        </div>
      </footer>

      <div className="footer-bottom">
        <span>
          © {new Date().getFullYear()} {t('landing.footerRights')}
        </span>
        <span>{t('app.tagline')}</span>
      </div>
    </div>
  )
}
