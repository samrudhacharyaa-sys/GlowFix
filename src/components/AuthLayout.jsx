import { CheckCircle2, Moon, Sun } from 'lucide-react'
import { usePrefs } from '../context/PrefsContext.jsx'
import LanguageMenu from './LanguageMenu.jsx'
import Logo from './Logo.jsx'

const POINTS = ['auth.panelPoint1', 'auth.panelPoint2', 'auth.panelPoint3']

export default function AuthLayout({ children }) {
  const { t, theme, toggleTheme } = usePrefs()

  return (
    <div className="auth-page">
      <aside className="auth-visual">
        <Logo />
        <div className="auth-visual-content">
          <span className="eyebrow">{t('app.department')}</span>
          <h2 style={{ marginTop: 14 }}>{t('auth.panelTitle')}</h2>
          <p>{t('auth.panelText')}</p>
          <ul className="auth-points">
            {POINTS.map((key) => (
              <li key={key}>
                <CheckCircle2 size={16} aria-hidden="true" />
                {t(key)}
              </li>
            ))}
          </ul>
        </div>
        <div className="auth-visual-foot">{t('landing.footerText')}</div>
      </aside>

      <main className="auth-panel">
        <div className="auth-topbar">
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
        </div>

        <div className="auth-form-wrap">
          <div className="auth-mobile-logo">
            <Logo />
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}
