import { useState } from 'react'
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/auth_store'
import AccessibilityMenu from '../features/scheduler/components/accessibility_menu'
import ColorPicker from '../features/scheduler/components/color_picker'

export default function SchedulerLayout() {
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
    { label: 'Inventory', path: '/inventory' },
    ...(user?.is_admin ? [{ label: 'Admin', path: '/admin' }] : []),
  ]

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-900">
      {/* Header */}
      <header className="flex-shrink-0 h-14 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 z-40">
        <div className="flex items-center justify-between px-4 h-full">
          {/* Left: Logo + Nav */}
          <div className="flex items-center gap-6">
            <Link to="/scheduler" className="flex items-center gap-2.5 group">
              <div className="w-7 h-7 rounded-md flex items-center justify-center text-white font-bold text-[11px] transition-transform group-hover:scale-105" style={{ backgroundColor: 'var(--accent)' }}>
                OI
              </div>
              <span className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight hidden sm:inline">
                Open Ireland
              </span>
            </Link>
            <nav className="hidden sm:flex items-center gap-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5">
              {nav_items.map((item) => {
                const active = location.pathname.startsWith(item.path)
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-all ${
                      active
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </Link>
                )
              })}
            </nav>
          </div>

          {/* Right: User + Settings */}
          <div className="flex items-center gap-1.5">
            <AccessibilityMenu on_open_color_picker={() => set_show_color_picker(!show_color_picker)} />

            {user && (
              <div className="flex items-center gap-2.5 ml-1">
                <div className="hidden sm:flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-semibold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    {user.username.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-sm text-slate-600 dark:text-slate-300 font-medium">
                    {user.username}
                  </span>
                  {user.is_admin && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-900/40 border border-sky-200 dark:border-sky-800">
                      admin
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handle_logout}
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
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
        <div className="absolute top-16 right-4 z-[60]">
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
