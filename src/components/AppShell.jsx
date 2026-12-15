import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import {
  ClipboardList,
  FilePlus2,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'
import { initials } from '../lib/format.js'
import LanguageMenu from './LanguageMenu.jsx'
import Logo from './Logo.jsx'

/* The citizen shell only ever contains citizen navigation: administrator
   links live in the separate /admin control room (AdminShell). */
const CITIZEN_NAV = [
  { to: '/dashboard', label: 'nav.dashboard', icon: LayoutDashboard },
  { to: '/report', label: 'nav.report', icon: FilePlus2 },
  { to: '/complaints', label: 'nav.myComplaints', icon: ClipboardList },
  { to: '/settings', label: 'nav.settings', icon: Settings },
]

export default function AppShell() {
  const { user, logout } = useAuth()
  const { t, theme, toggleTheme } = usePrefs()
  const location = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  const current =
    CITIZEN_NAV.find(
      (item) =>
        location.pathname === item.to ||
        (item.to !== '/dashboard' && location.pathname.startsWith(`${item.to}/`)),
    ) || CITIZEN_NAV[0]

  const title = location.pathname.includes('/complaints/')
    ? t('details.title')
    : t(current.label)

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay${open ? ' show' : ''}`}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      <aside
        className={`sidebar${open ? ' open' : ''}`}
        aria-label={t('nav.portal')}
      >
        <Logo to="/dashboard" />
        <span className="sidebar-role">{t('nav.portal')}</span>

        <nav className="sidebar-nav">
          {CITIZEN_NAV.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                <Icon size={18} aria-hidden="true" />
                {t(item.label)}
              </NavLink>
            )
          })}
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-card">
          <strong>{t('dash.quickReport')}</strong>
          <p>{t('dash.quickReportText')}</p>
          <Link to="/report" className="btn btn-primary btn-sm btn-block">
            {t('landing.ctaReport')}
          </Link>
        </div>

        <div className="sidebar-user">
          <span className="avatar" aria-hidden="true">
            {initials(user?.name || '')}
          </span>
          <div className="sidebar-user-info">
            <strong>{user?.name}</strong>
            <span>{t('common.citizen')}</span>
          </div>
          <button type="button" className="sidebar-logout" onClick={handleLogout} title={t('common.signOut')}>
            <LogOut size={17} />
            <span className="sr-only">{t('common.signOut')}</span>
          </button>
        </div>
      </aside>

      <div className="shell-main">
        <header className="topbar">
          <button
            type="button"
            className="icon-btn hamburger"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? t('common.close') : t('common.menu')}
            aria-expanded={open}
          >
            {open ? <X size={19} /> : <Menu size={19} />}
          </button>

          <div>
            <div className="topbar-title">{title}</div>
            <div className="topbar-crumb">{t('app.department')}</div>
          </div>

          <div className="topbar-actions">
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
            <Link to="/settings" className="topbar-user">
              <span className="avatar" aria-hidden="true">
                {initials(user?.name || '')}
              </span>
              <span>{user?.name?.split(' ')[0]}</span>
            </Link>
          </div>
        </header>

        <main className="page">
          <Outlet />
        </main>

        <nav className="tabbar" aria-label={t('nav.portal')}>
          {CITIZEN_NAV.map((tab) => {
            const Icon = tab.icon
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                className={({ isActive }) => `tab-item${isActive ? ' active' : ''}`}
              >
                <Icon size={21} strokeWidth={2.1} aria-hidden="true" />
                <span>{t(tab.label)}</span>
              </NavLink>
            )
          })}
        </nav>
      </div>
    </div>
  )
}
