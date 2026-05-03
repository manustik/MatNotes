import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { LayoutDashboard, Users, AlertTriangle, Sparkles, Ticket, Gift, Megaphone, LogOut, Menu, X, Shield } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'

const NAV_ITEMS = [
  { to: '/admin',               label: 'Resumen',     icon: LayoutDashboard, end: true,  disabled: false },
  { to: '/admin/users',         label: 'Usuarios',    icon: Users,           end: false, disabled: false },
  { to: '/admin/announcements', label: 'Anuncios',    icon: Megaphone,       end: false, disabled: false },
  { to: '/admin/codes',         label: 'Códigos',     icon: Ticket,          end: false, disabled: false },
  { to: '/admin/referrals',     label: 'Referidos',   icon: Gift,            end: false, disabled: false },
  { to: '/admin/ai',            label: 'Uso de IA',   icon: Sparkles,        end: false, disabled: false },
  { to: '/admin/reports',       label: 'Reportes',    icon: AlertTriangle,   end: false, disabled: true  },
]

export function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const navigate = useNavigate()
  const signOut = useAuthStore((s) => s.signOut)
  const user = useAuthStore((s) => s.user)

  const handleLogout = async () => {
    await signOut()
    navigate('/auth/login')
  }

  return (
    <div className="min-h-dvh bg-[#080B12] text-white">
      {/* Mobile top bar */}
      <header className="flex items-center justify-between border-b border-white/[0.06] bg-[#0B0F17] px-4 py-3 md:hidden">
        <div className="flex items-center gap-2">
          <Shield className="size-5 text-emerald-400" />
          <span className="font-semibold">MatNotes Admin</span>
        </div>
        <button
          onClick={() => setMobileOpen(true)}
          className="rounded-lg border border-white/[0.08] p-2 active:bg-white/[0.04]"
        >
          <Menu className="size-4" />
        </button>
      </header>

      <div className="flex">
        {/* Sidebar — desktop persistent, mobile drawer */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-white/[0.06] bg-[#0B0F17] transition-transform md:relative md:translate-x-0 ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
            <div className="flex items-center gap-2">
              <Shield className="size-5 text-emerald-400" />
              <span className="text-sm font-semibold">MatNotes Admin</span>
            </div>
            <button
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-1 md:hidden"
            >
              <X className="size-4 text-white/50" />
            </button>
          </div>

          <nav className="flex-1 space-y-1 px-3 py-4">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end, disabled }) => {
              if (disabled) {
                return (
                  <div
                    key={to}
                    className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/20"
                  >
                    <Icon className="size-4" />
                    <span>{label}</span>
                    <span className="ml-auto rounded bg-white/[0.05] px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-white/30">
                      Próx.
                    </span>
                  </div>
                )
              }
              return (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                      isActive
                        ? 'bg-white/[0.08] text-white'
                        : 'text-white/50 hover:bg-white/[0.04] hover:text-white/80'
                    }`
                  }
                >
                  <Icon className="size-4" />
                  <span>{label}</span>
                </NavLink>
              )
            })}
          </nav>

          <div className="border-t border-white/[0.06] p-3">
            <div className="mb-2 rounded-lg bg-white/[0.03] px-3 py-2">
              <p className="text-[10px] uppercase tracking-widest text-white/30">
                Sesión iniciada como
              </p>
              <p className="mt-0.5 truncate text-sm text-white/80">{user?.email}</p>
            </div>
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/50 transition-colors hover:bg-white/[0.04] hover:text-white"
            >
              <LogOut className="size-4" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </aside>

        {/* Mobile overlay */}
        {mobileOpen && (
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-30 bg-black/60 md:hidden"
          />
        )}

        {/* Main content */}
        <main className="flex-1 overflow-x-hidden">
          <div className="mx-auto max-w-screen-2xl px-4 py-6 md:px-8 md:py-10">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
