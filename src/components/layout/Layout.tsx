import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { cn } from '../../utils'

const NAV = [
  { to: '/',         label: 'Dashboard',  icon: IconDash   },
  { to: '/devices',  label: 'Devices',    icon: IconDevice },
  { to: '/map',      label: 'Map',        icon: IconMap    },
  { to: '/tenants',  label: 'Tenants',    icon: IconTenant, adminOnly: true },
]

export default function Layout() {
  const { user, logout, isSuperAdmin } = useAuth()

  return (
    <div className="flex h-screen overflow-hidden bg-bg-base">
      {/* ── Sidebar ── */}
      <aside className="w-56 flex-shrink-0 flex flex-col border-r border-bg-border bg-bg-surface">
        {/* Logo */}
        <div className="px-5 py-5 border-b border-bg-border">
          <div className="flex items-center gap-2.5">
            <div className="relative w-7 h-7">
              <div className="absolute inset-0 rounded-md bg-cyan/20 blur-sm" />
              <div className="relative w-7 h-7 rounded-md bg-cyan/10 border border-cyan/30 flex items-center justify-center">
                <IconWave className="w-4 h-4 text-cyan" />
              </div>
            </div>
            <div>
              <p className="text-sm font-semibold text-text-primary tracking-wide">SeismicFlow</p>
              <p className="text-[10px] font-mono text-text-muted uppercase tracking-widest">Monitor</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5">
          {NAV.filter(n => !n.adminOnly || isSuperAdmin).map(n => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) => cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all',
                isActive
                  ? 'bg-cyan/10 text-cyan border border-cyan/20'
                  : 'text-text-secondary hover:text-text-primary hover:bg-bg-raised'
              )}
            >
              <n.icon className="w-4 h-4 flex-shrink-0" />
              {n.label}
            </NavLink>
          ))}
        </nav>

        {/* User */}
        <div className="p-3 border-t border-bg-border">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="w-7 h-7 rounded-full bg-cyan/10 border border-cyan/20 flex items-center justify-center text-cyan text-xs font-bold">
              {user?.username?.[0]?.toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-text-primary truncate">{user?.username}</p>
              <p className="text-[10px] font-mono text-text-muted truncate">
                {user?.roles?.[0] ?? 'user'}
              </p>
            </div>
            <button onClick={logout} title="Logout"
              className="text-text-muted hover:text-red transition-colors flex-shrink-0">
              <IconLogout className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main ── */}
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  )
}

// ── Icons ─────────────────────────────────────────────────────────────────────
function IconMap({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none">
      <path d="M1 3l5 2 4-2 5 2v9l-5-2-4 2-5-2V3Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"/>
      <path d="M6 5v8M10 3v8" stroke="currentColor" strokeWidth="1.2"/>
    </svg>
  )
}
function IconWave({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none">
      <path d="M1 8 Q3 4 5 8 Q7 12 9 8 Q11 4 13 8 Q15 12 15 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  )
}
function IconDash({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none">
      <rect x="1" y="1" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.2"/>
      <rect x="9" y="1" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.2"/>
      <rect x="1" y="9" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.2"/>
      <rect x="9" y="9" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.2"/>
    </svg>
  )
}
function IconDevice({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none">
      <rect x="2" y="4" width="12" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.2"/>
      <path d="M5 7h6M5 9.5h3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
      <circle cx="12" cy="4" r="2" fill="currentColor" className="text-current"/>
    </svg>
  )
}
function IconTenant({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none">
      <path d="M8 1L14 4V7C14 10.3 11.5 13.4 8 15 4.5 13.4 2 10.3 2 7V4L8 1Z" stroke="currentColor" strokeWidth="1.2"/>
      <path d="M6 8l1.5 1.5L10 6.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  )
}
function IconLogout({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none">
      <path d="M6 2H3a1 1 0 00-1 1v10a1 1 0 001 1h3M11 11l3-3-3-3M14 8H6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  )
}
