import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { useEffect } from 'react'
import { AuthProvider } from './context/AuthContext.jsx'
import { PrefsProvider } from './context/PrefsContext.jsx'
import { ToastProvider } from './context/ToastContext.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import AppShell from './components/AppShell.jsx'
import AdminShell from './components/AdminShell.jsx'
import TechnicianShell from './components/TechnicianShell.jsx'
import Landing from './pages/Landing.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import AdminLogin from './pages/AdminLogin.jsx'
import AdminRegister from './pages/AdminRegister.jsx'
import OwnerSetup from './pages/OwnerSetup.jsx'
import AdminForgotPassword from './pages/AdminForgotPassword.jsx'
import AdminResetPassword from './pages/AdminResetPassword.jsx'
import CitizenDashboard from './pages/CitizenDashboard.jsx'
import ReportFault from './pages/ReportFault.jsx'
import MyComplaints from './pages/MyComplaints.jsx'
import ComplaintDetails from './pages/ComplaintDetails.jsx'
import AdminDashboard from './pages/AdminDashboard.jsx'
import ManageComplaints from './pages/ManageComplaints.jsx'
import AdminComplaintDetails from './pages/AdminComplaintDetails.jsx'
import AdminPoles from './pages/AdminPoles.jsx'
import AdminCrews from './pages/AdminCrews.jsx'
import AdminAnalytics from './pages/AdminAnalytics.jsx'
import AdminAudit from './pages/AdminAudit.jsx'
import AdminSettings from './pages/AdminSettings.jsx'
import TechnicianJobs from './pages/TechnicianJobs.jsx'
import TechnicianJob from './pages/TechnicianJob.jsx'
import OwnerConsole from './pages/OwnerConsole.jsx'
import Install from './pages/Install.jsx'
import Settings from './pages/Settings.jsx'
import NotFound from './pages/NotFound.jsx'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])
  return null
}

export default function App() {
  return (
    <PrefsProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Routes>
              {/* Public citizen website */}
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/install" element={<Install />} />

              {/* Private staff entrance */}
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/admin/register" element={<AdminRegister />} />
              <Route path="/admin/setup" element={<OwnerSetup />} />
              <Route path="/admin/forgot-password" element={<AdminForgotPassword />} />
              <Route path="/admin/reset-password" element={<AdminResetPassword />} />

              {/* Citizen website — protected, citizen accounts only */}
              <Route
                element={
                  <ProtectedRoute roles={['citizen']}>
                    <AppShell />
                  </ProtectedRoute>
                }
              >
                <Route path="/dashboard" element={<CitizenDashboard />} />
                <Route path="/report" element={<ReportFault />} />
                <Route path="/complaints" element={<MyComplaints />} />
                <Route path="/complaints/:id" element={<ComplaintDetails />} />
                <Route path="/settings" element={<Settings />} />
              </Route>

              {/* Private municipal control room */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute roles={['admin', 'owner']}>
                    <AdminShell />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="dashboard" element={<AdminDashboard />} />
                <Route path="complaints" element={<ManageComplaints />} />
                <Route path="complaints/:id" element={<AdminComplaintDetails />} />
                <Route path="poles" element={<AdminPoles />} />
                <Route path="crews" element={<AdminCrews />} />
                <Route path="analytics" element={<AdminAnalytics />} />
                <Route path="audit" element={<AdminAudit />} />
                <Route path="settings" element={<AdminSettings />} />
              </Route>

              <Route
                path="/owner"
                element={
                  <ProtectedRoute roles={['owner']}>
                    <AdminShell />
                  </ProtectedRoute>
                }
              >
                <Route index element={<OwnerConsole />} />
              </Route>

              {/* Field crew workspace */}
              <Route
                path="/technician"
                element={
                  <ProtectedRoute roles={['technician']}>
                    <TechnicianShell />
                  </ProtectedRoute>
                }
              >
                <Route index element={<TechnicianJobs />} />
                <Route path="jobs/:id" element={<TechnicianJob />} />
              </Route>

              <Route path="/admin/*" element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </PrefsProvider>
  )
}
