import { useState } from 'react'
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/auth_store'
import ColorPicker from '../features/scheduler/components/color_picker'

export default function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const [show_color_picker, set_show_color_picker] = useState(false)

  const handle_logout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  const nav_items = [
    { label: 'Scheduler', path: '/scheduler' },
    { label: 'My Bookings', path: '/my-bookings' },
    { label: 'Inventory', path: '/inventory' },
    ...(user?.is_admin ? [{ label: 'Admin', path: '/admin' }] : []),
  ]

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-slate-950">
      {/* Shared top bar */}
      <header className="flex-shrink-0 h-12 bg-slate-900 border-b border-slate-800 z-40">
        <div className="flex items-center justify-between px-4 h-full">
          {/* Left: Logo + Nav */}
          <div className="flex items-center gap-5">
            <Link to="/scheduler" className="flex items-center gap-2.5 group">
              <div
                className="w-7 h-7 rounded-md flex items-center justify-center text-white font-bold text-[11px] transition-transform group-hover:scale-105"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                OI
              </div>
              <span className="text-sm font-semibold text-white tracking-tight hidden sm:inline">
                Open Ireland
              </span>
            </Link>

            <nav className="flex items-center gap-0.5">
              {nav_items.map((item) => {
                const active = location.pathname === item.path || location.pathname.startsWith(item.path + '/')
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                      active
                        ? 'text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                    }`}
                    style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                  >
                    {item.label}
                  </Link>
                )
              })}
            </nav>
          </div>

          {/* Right: Color picker + User + Logout */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => set_show_color_picker(!show_color_picker)}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
              aria-label="Accent color"
              title="Accent color"
            >
              <div
                className="w-4 h-4 rounded-full border-2 border-slate-600"
                style={{ backgroundColor: 'var(--accent)' }}
              />
            </button>

            {user && (
              <div className="flex items-center gap-2 ml-1">
                <div className="hidden sm:flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center text-[10px] font-semibold text-slate-300 border border-slate-700">
                    {user.username.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-xs text-slate-400 font-medium">
                    {user.username}
                  </span>
                  {user.is_admin && (
                    <span
                      className="text-[9px] px-1.5 py-0.5 rounded font-semibold uppercase tracking-wide text-white/90"
                      style={{ backgroundColor: 'var(--accent)', opacity: 0.85 }}
                    >
                      admin
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handle_logout}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-800 transition-colors"
                  title="Sign out"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Color picker overlay */}
      {show_color_picker && (
        <div className="absolute top-14 right-4 z-[60]">
          <ColorPicker on_close={() => set_show_color_picker(false)} />
        </div>
      )}

      {/* Main content */}
      <main className="flex-1 overflow-hidden">
        <Outlet />
      </main>
    </div>
  )
}
