import { NavLink, Outlet } from 'react-router-dom'

const NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Dashboard' },
  { to: '/admin/approvals', label: 'Approvals' },
  { to: '/admin/bookings', label: 'Bookings' },
  { to: '/admin/users', label: 'Users' },
]

export default function AdminLayout() {
  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex-shrink-0 border-b border-slate-800 bg-slate-900/50 px-4">
        <nav className="flex items-center gap-1 -mb-px">
          {NAV_ITEMS.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `px-3 py-2.5 text-xs font-medium border-b-2 transition-colors ${
                  isActive ? '' : 'border-transparent text-slate-400 hover:text-slate-200'
                }`
              }
              style={({ isActive }) =>
                isActive ? { color: 'var(--accent)', borderBottomColor: 'var(--accent)' } : undefined
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>
      <div className="flex-1 overflow-y-auto p-6">
        <Outlet />
      </div>
    </div>
  )
}
