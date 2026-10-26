import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiClient } from '../../api/client'
import type { Booking, BookingStatus } from '../../types/booking'

interface WeekResponse {
  week_start: string
  week_end: string
  slots: Record<string, Booking[]>
}

function getMonday(d: Date): string {
  const date = new Date(d)
  const day = date.getDay()
  const diff = date.getDate() - day + (day === 0 ? -6 : 1)
  date.setDate(diff)
  return date.toISOString().split('T')[0]
}

function shiftWeek(dateStr: string, weeks: number): string {
  const d = new Date(dateStr + 'T00:00:00')
  d.setDate(d.getDate() + weeks * 7)
  return d.toISOString().split('T')[0]
}

const ALL_STATUSES: BookingStatus[] = ['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'EXPIRED']

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PENDING: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
    CONFIRMED: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
    REJECTED: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
    CANCELLED: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
    EXPIRED: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300',
  }
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${styles[status] ?? styles.EXPIRED}`}>
      {status}
    </span>
  )
}

export default function BookingsPage() {
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()))
  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'ALL'>('ALL')
  const [userSearch, setUserSearch] = useState('')
  const [deviceSearch, setDeviceSearch] = useState('')

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'bookingsWeek', weekStart],
    queryFn: () =>
      apiClient.get<WeekResponse>(`/bookings/week?week_start=${weekStart}&schedulable_only=false`),
  })

  const allBookings = useMemo(() => {
    if (!data?.slots) return []
    const flat: Booking[] = []
    for (const list of Object.values(data.slots)) {
      flat.push(...list)
    }
    // Deduplicate by id
    const seen = new Set<number>()
    return flat.filter((b) => {
      if (seen.has(b.id)) return false
      seen.add(b.id)
      return true
    }).sort((a, b) => a.start_date.localeCompare(b.start_date))
  }, [data])

  const filtered = useMemo(() => {
    let result = allBookings
    if (statusFilter !== 'ALL') {
      result = result.filter((b) => b.status === statusFilter)
    }
    if (userSearch.trim()) {
      const term = userSearch.toLowerCase()
      result = result.filter((b) => b.user.username.toLowerCase().includes(term))
    }
    if (deviceSearch.trim()) {
      const term = deviceSearch.toLowerCase()
      result = result.filter((b) => b.device.name.toLowerCase().includes(term))
    }
    return result
  }, [allBookings, statusFilter, userSearch, deviceSearch])

  return (
    <div>
      <h2 className="mb-6 text-xl font-semibold text-gray-900 dark:text-white">All Bookings</h2>

      {/* Week nav + filters */}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setWeekStart(shiftWeek(weekStart, -1))}
            className="rounded border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-700"
          >
            ← Prev
          </button>
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Week of {weekStart}
          </span>
          <button
            onClick={() => setWeekStart(shiftWeek(weekStart, 1))}
            className="rounded border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-700"
          >
            Next →
          </button>
          <button
            onClick={() => setWeekStart(getMonday(new Date()))}
            className="rounded border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-700"
          >
            Today
          </button>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as BookingStatus | 'ALL')}
          className="rounded border border-gray-300 bg-white px-3 py-1.5 text-sm dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
        >
          <option value="ALL">All Statuses</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        <input
          type="text"
          placeholder="Search user..."
          value={userSearch}
          onChange={(e) => setUserSearch(e.target.value)}
          className="rounded border border-gray-300 px-3 py-1.5 text-sm dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
        />

        <input
          type="text"
          placeholder="Search device..."
          value={deviceSearch}
          onChange={(e) => setDeviceSearch(e.target.value)}
          className="rounded border border-gray-300 px-3 py-1.5 text-sm dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
        />
      </div>

      {isError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
          Failed to load bookings.
        </div>
      )}

      {isLoading && (
        <div className="py-12 text-center text-gray-500 dark:text-gray-400">Loading...</div>
      )}

      {!isLoading && filtered.length === 0 && (
        <div className="rounded-lg border border-gray-200 bg-white p-8 text-center text-gray-500 shadow-sm dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">
          No bookings found for this week{statusFilter !== 'ALL' ? ` with status ${statusFilter}` : ''}.
        </div>
      )}

      {filtered.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-900/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">ID</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">User</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Device</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Date</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Conflict</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Comment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {filtered.map((booking) => (
                  <tr
                    key={booking.id}
                    className={
                      booking.has_conflict
                        ? 'bg-amber-50 dark:bg-amber-900/10'
                        : 'bg-white dark:bg-gray-800'
                    }
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
                      {booking.id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-900 dark:text-gray-100">
                      {booking.user.username}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-900 dark:text-gray-100">
                      {booking.device.name}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                      {booking.start_date}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm">
                      <StatusBadge status={booking.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm">
                      {booking.has_conflict ? (
                        <span className="font-medium text-amber-600 dark:text-amber-400">Yes</span>
                      ) : (
                        <span className="text-gray-400">No</span>
                      )}
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
                      {booking.comment ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-900/50 dark:text-gray-400">
            {filtered.length} booking{filtered.length !== 1 ? 's' : ''} shown
          </div>
        </div>
      )}
    </div>
  )
}
