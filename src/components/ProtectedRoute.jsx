import { Navigate, useLocation } from 'react-router'
import { useAuth } from '../context/AuthContext.jsx'
import { FullPageLoader } from './Spinner.jsx'

export const HOME_FOR_ROLE = {
  owner: '/owner',
  admin: '/admin/dashboard',
  technician: '/technician',
  citizen: '/dashboard',
}

export default function ProtectedRoute({ roles, children }) {
  const { user, booting } = useAuth()
  const location = useLocation()

  if (booting) return <FullPageLoader />

  if (!user) {
    const staffArea = roles?.some(
      (value) => value === 'admin' || value === 'owner' || value === 'technician',
    )
    return (
      <Navigate
        to={staffArea ? '/admin/login' : '/login'}
        replace
        state={{ from: location.pathname }}
      />
    )
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to={HOME_FOR_ROLE[user.role] || '/dashboard'} replace />
  }

  return children
}
