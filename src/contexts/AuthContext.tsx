import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { login as apiLogin, refreshToken } from '../api'
import type { AuthUser, LoginResponse } from '../types'

interface AuthCtx {
  user:    AuthUser | null
  token:   string | null
  loading: boolean
  login:   (username: string, password: string) => Promise<void>
  logout:  () => void
  isSuperAdmin: boolean
  isTenantAdmin: boolean
}

const Ctx = createContext<AuthCtx | null>(null)

function decodeToken(token: string): AuthUser | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]))
    const roles: string[] = payload.realm_access?.roles ?? []
    return {
      sub:       payload.sub,
      username:  payload.preferred_username ?? payload.sub,
      email:     payload.email ?? '',
      roles,
      tenant_id: payload.tenant_id ?? null,
    }
  } catch { return null }
}

function isExpired(token: string): boolean {
  try {
    const { exp } = JSON.parse(atob(token.split('.')[1]))
    return Date.now() / 1000 > exp - 30
  } catch { return true }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken]   = useState<string | null>(() => localStorage.getItem('sf_access_token'))
  const [user, setUser]     = useState<AuthUser | null>(() => {
    const t = localStorage.getItem('sf_access_token')
    return t ? decodeToken(t) : null
  })
  const [loading, setLoading] = useState(false)

  // Auto-refresh on mount if token is expired
  useEffect(() => {
    const refresh = localStorage.getItem('sf_refresh_token')
    if (token && isExpired(token) && refresh) {
      refreshToken(refresh)
        .then(save)
        .catch(() => { localStorage.clear(); setToken(null); setUser(null) })
    }
  }, [])

  function save(data: LoginResponse) {
    localStorage.setItem('sf_access_token',  data.access_token)
    localStorage.setItem('sf_refresh_token', data.refresh_token)
    setToken(data.access_token)
    setUser(decodeToken(data.access_token))
  }

  async function login(username: string, password: string) {
    setLoading(true)
    try {
      const data = await apiLogin(username, password)
      save(data)
    } finally {
      setLoading(false)
    }
  }

  function logout() {
    localStorage.removeItem('sf_access_token')
    localStorage.removeItem('sf_refresh_token')
    setToken(null)
    setUser(null)
  }

  const isSuperAdmin  = user?.roles.includes('super-admin')  ?? false
  const isTenantAdmin = user?.roles.includes('tenant-admin') ?? false

  return (
    <Ctx.Provider value={{ user, token, loading, login, logout, isSuperAdmin, isTenantAdmin }}>
      {children}
    </Ctx.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be inside AuthProvider')
  return ctx
}
