import { Link, Outlet, useNavigate } from 'react-router'
import { LogOut, Wrench } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'

/* Field crew workspace: only the jobs assigned to this technician. */
export default function TechnicianShell() {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = usePrefs()
  const navigate = useNavigate()

  const signOut = () => {
    logout()
    navigate('/admin/login', { replace: true })
  }

  return (
    <div className="tech-shell">
      <header className="tech-topbar">
        <Link to="/technician" className="tech-brand">
          <span className="tech-mark" aria-hidden="true">
            <Wrench size={17} />
          </span>
          <span>
            <strong>GlowFix Field</strong>
            <span>Assigned repair jobs</span>
          </span>
        </Link>

        <div className="tech-actions">
          <button type="button" className="icon-btn" onClick={toggleTheme}>
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
          <span className="tech-user">{user?.name}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={signOut}>
            <LogOut size={14} />
            Sign out
          </button>
        </div>
      </header>

      <main className="tech-page">
        <Outlet />
      </main>
    </div>
  )
}
