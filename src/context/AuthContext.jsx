import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, setToken } from '../lib/api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [booting, setBooting] = useState(true)

  useEffect(() => {
    let cancelled = false
    api('/auth/me')
      .then((data) => {
        if (!cancelled) setUser(data.user)
      })
      .catch(() => {
        if (!cancelled) {
          setToken(null)
          setUser(null)
        }
      })
      .finally(() => {
        if (!cancelled) setBooting(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const applySession = useCallback((data) => {
    setToken(data.token)
    setUser(data.user)
    return data.user
  }, [])

  const login = useCallback(
    async (email, password, code = '') =>
      applySession(await api('/auth/login', { method: 'POST', body: { email, password, code } })),
    [applySession],
  )

  const adminLogin = useCallback(
    async (email, password, code = '') =>
      applySession(await api('/auth/admin/login', { method: 'POST', body: { email, password, code } })),
    [applySession],
  )

  const register = useCallback(
    async (payload) => applySession(await api('/auth/register', { method: 'POST', body: payload })),
    [applySession],
  )

  const adminRegister = useCallback(
    async (payload) =>
      applySession(await api('/auth/admin/register', { method: 'POST', body: payload })),
    [applySession],
  )

  const ownerSetupStatus = useCallback(
    async () => api('/auth/owner/setup-status'),
    [],
  )

  const setupOwner = useCallback(
    async (payload) =>
      applySession(await api('/auth/owner/setup', { method: 'POST', body: payload })),
    [applySession],
  )

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
  }, [])

  const updateUser = useCallback((patch) => {
    setUser((current) => (current ? { ...current, ...patch } : current))
  }, [])

  const refreshUser = useCallback(async () => {
    const data = await api('/auth/me')
    setUser(data.user)
    return data.user
  }, [])

  const value = useMemo(
    () => ({
      user,
      booting,
      login,
      adminLogin,
      register,
      adminRegister,
      ownerSetupStatus,
      setupOwner,
      logout,
      updateUser,
      refreshUser,
    }),
    [
      user,
      booting,
      login,
      adminLogin,
      register,
      adminRegister,
      ownerSetupStatus,
      setupOwner,
      logout,
      updateUser,
      refreshUser,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
