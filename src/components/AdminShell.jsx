import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import {
  Activity,
  BarChart3,
  ClipboardList,
  Crown,
  ExternalLink,
  FileClock,
  Lightbulb,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  Users,
  Wrench,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'
import { initials } from '../lib/format.js'

/* Private municipal control room. It is a completely separate interface
   from the citizen website: its own chrome, navigation and wording. */
const NAV = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: Activity },
  { to: '/admin/complaints', label: 'Complaints', icon: ClipboardList },
  { to: '/admin/poles', label: 'Street light poles', icon: Lightbulb },
  { to: '/admin/crews', label: 'Crews & technicians', icon: Users },
  { to: '/admin/analytics', label: 'Analytics & reports', icon: BarChart3 },
  { to: '/admin/audit', label: 'Audit log', icon: FileClock },
  { to: '/admin/settings', label: 'Control room settings', icon: ShieldCheck },
]

export default function AdminShell() {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = usePrefs()
  const location = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [clock, setClock] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  const isOwner = user?.role === 'owner'
  const items = isOwner
    ? [
        ...NAV,
        { to: '/owner', label: 'Owner console', icon: Crown },
      ]
    : NAV

  const current =
    items.find(
      (item) =>
        location.pathname === item.to || location.pathname.startsWith(`${item.to}/`),
    ) || items[0]

  const title =
    location.pathname.includes('/complaints/') && location.pathname !== '/admin/complaints'
      ? 'Complaint record'
      : current.label

  const handleLogout = () => {
    logout()
    navigate('/admin/login', { replace: true })
  }

  return (
    <div className="adm-shell">
      <div
        className={`adm-overlay${open ? ' show' : ''}`}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      <aside className={`adm-sidebar${open ? ' open' : ''}`} aria-label="Municipal control room">
        <Link to="/admin/dashboard" className="adm-brand">
          <span className="adm-brand-mark" aria-hidden="true">
            <Wrench size={18} />
          </span>
          <span className="adm-brand-text">
            <strong>GlowFix</strong>
            <span>Control room</span>
          </span>
        </Link>

        <span className="adm-zone">
          <span className="adm-live" aria-hidden="true" />
          Bengaluru · Street light division
        </span>

        <nav className="adm-nav">
          {items.map((item) => {
            const Icon = item.icon
            const end = item.to === '/admin/dashboard'
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={end}
                className={({ isActive }) => `adm-link${isActive ? ' active' : ''}`}
              >
                <Icon size={17} aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <Link to="/" className="adm-escape">
          <ExternalLink size={14} aria-hidden="true" />
          Open citizen website
        </Link>

        <div className="adm-user">
          <span className="avatar" aria-hidden="true">
            {initials(user?.name || '')}
          </span>
          <div className="adm-user-info">
            <strong>{user?.name}</strong>
            <span>{isOwner ? 'Owner' : 'Administrator'}</span>
          </div>
          <button
            type="button"
            className="sidebar-logout"
            onClick={handleLogout}
            title="Sign out"
          >
            <LogOut size={16} />
            <span className="sr-only">Sign out</span>
          </button>
        </div>
      </aside>

      <div className="adm-main">
        <header className="adm-topbar">
          <button
            type="button"
            className="icon-btn adm-hamburger"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? 'Close navigation' : 'Open navigation'}
            aria-expanded={open}
          >
            {open ? <X size={19} /> : <Menu size={19} />}
          </button>

          <div className="adm-title-wrap">
            <span className="adm-title">{title}</span>
            <span className="adm-crumb">
              Municipal control room · restricted access
            </span>
          </div>

          <div className="adm-actions">
            <span className="adm-clock">
              <span className="adm-live" aria-hidden="true" />
              {clock.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
            </span>
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <span className="adm-role-pill">
              <ShieldCheck size={13} aria-hidden="true" />
              {isOwner ? 'Owner' : 'Admin'}
            </span>
          </div>
        </header>

        <main className="adm-page">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
