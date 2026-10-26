import { useDashboardStats } from '../../features/admin/hooks/use_admin_data'

const statCards = [
  { key: 'total_devices' as const, label: 'Total Devices', icon: '⊞', color: 'blue' },
  { key: 'pending_bookings' as const, label: 'Pending Bookings', icon: '◷', color: 'yellow' },
  { key: 'active_bookings' as const, label: 'Active Bookings', icon: '▶', color: 'green' },
  { key: 'total_users' as const, label: 'Total Users', icon: '◉', color: 'purple' },
] as const

const colorMap = {
  blue: 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
  yellow: 'bg-yellow-50 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400',
  green: 'bg-green-50 text-green-600 dark:bg-green-900/30 dark:text-green-400',
  purple: 'bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400',
}

export default function DashboardPage() {
  const { data, isLoading, isError } = useDashboardStats()

  return (
    <div data-agent-action="view-stats">
      <h2 className="mb-6 text-xl font-semibold text-gray-900 dark:text-white">Dashboard</h2>

      {isError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
          Failed to load dashboard stats.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <div
            key={card.key}
            className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800"
          >
            <div className="flex items-center gap-3">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-lg text-lg ${colorMap[card.color]}`}
              >
                {card.icon}
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {isLoading ? '—' : (data?.[card.key] ?? 0)}
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400">{card.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
