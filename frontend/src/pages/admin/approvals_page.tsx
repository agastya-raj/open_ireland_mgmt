import { useState } from 'react'
import {
  usePendingBookings,
  useApproveBooking,
  useRejectBooking,
  useApproveGroup,
  useRejectGroup,
} from '../../features/admin/hooks/use_admin_data'
import type { Booking } from '../../types/booking'

const PAGE_SIZE = 50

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

function groupBookings(bookings: Booking[]): Map<string, Booking[]> {
  const groups = new Map<string, Booking[]>()
  for (const b of bookings) {
    const key = b.grouped_booking_id
    const existing = groups.get(key)
    if (existing) {
      existing.push(b)
    } else {
      groups.set(key, [b])
    }
  }
  return groups
}

export default function ApprovalsPage() {
  const [offset, setOffset] = useState(0)
  const { data, isLoading, isError } = usePendingBookings(PAGE_SIZE, offset)
  const approveMutation = useApproveBooking()
  const rejectMutation = useRejectBooking()
  const approveGroupMutation = useApproveGroup()
  const rejectGroupMutation = useRejectGroup()

  const bookings = data?.items ?? []
  const total = data?.total ?? 0
  const grouped = groupBookings(bookings)
  const hasMultipleGroups = [...grouped.values()].some((g) => g.length > 1)

  return (
    <div>
      <h2 className="mb-6 text-xl font-semibold text-gray-900 dark:text-white">Pending Approvals</h2>

      {isError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
          Failed to load pending bookings.
        </div>
      )}

      {!isLoading && bookings.length === 0 && (
        <div className="rounded-lg border border-gray-200 bg-white p-8 text-center text-gray-500 shadow-sm dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">
          No pending bookings to review.
        </div>
      )}

      {bookings.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-900/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">User</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Device</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Date</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Conflict</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Group</th>
                  <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {bookings.map((booking) => {
                  const groupSize = grouped.get(booking.grouped_booking_id)?.length ?? 1
                  return (
                    <tr
                      key={booking.id}
                      className={
                        booking.has_conflict
                          ? 'bg-amber-50 dark:bg-amber-900/10'
                          : 'bg-white dark:bg-gray-800'
                      }
                    >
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
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
                        {groupSize > 1 ? `${groupSize} items` : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            data-agent-action="approve"
                            data-booking-id={booking.id}
                            onClick={() => approveMutation.mutate(booking.id)}
                            disabled={approveMutation.isPending}
                            className="rounded bg-green-600 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-green-700 disabled:opacity-50"
                          >
                            Approve
                          </button>
                          <button
                            data-agent-action="reject"
                            data-booking-id={booking.id}
                            onClick={() => rejectMutation.mutate(booking.id)}
                            disabled={rejectMutation.isPending}
                            className="rounded bg-red-600 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Group actions */}
          {hasMultipleGroups && (
            <div className="border-t border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-900/50">
              <p className="mb-2 text-xs font-medium uppercase text-gray-500 dark:text-gray-400">
                Group Actions
              </p>
              <div className="flex flex-wrap gap-2">
                {[...grouped.entries()]
                  .filter(([, items]) => items.length > 1)
                  .map(([groupId, items]) => (
                    <div key={groupId} className="flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-1 dark:border-gray-600 dark:bg-gray-800">
                      <span className="mr-1 text-xs text-gray-500 dark:text-gray-400">
                        {items[0].user.username} ({items.length} bookings)
                      </span>
                      <button
                        data-agent-action="approve"
                        data-group-id={groupId}
                        onClick={() => approveGroupMutation.mutate(groupId)}
                        disabled={approveGroupMutation.isPending}
                        className="rounded bg-green-600 px-2 py-0.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
                      >
                        Approve All
                      </button>
                      <button
                        data-agent-action="reject"
                        data-group-id={groupId}
                        onClick={() => rejectGroupMutation.mutate(groupId)}
                        disabled={rejectGroupMutation.isPending}
                        className="rounded bg-red-600 px-2 py-0.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        Reject All
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Pagination */}
          {total > PAGE_SIZE && (
            <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-900/50">
              <span className="text-sm text-gray-600 dark:text-gray-400">
                Showing {offset + 1}–{Math.min(offset + PAGE_SIZE, total)} of {total}
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                  disabled={offset === 0}
                  className="rounded border border-gray-300 px-3 py-1 text-sm disabled:opacity-50 dark:border-gray-600"
                >
                  Previous
                </button>
                <button
                  onClick={() => setOffset(offset + PAGE_SIZE)}
                  disabled={offset + PAGE_SIZE >= total}
                  className="rounded border border-gray-300 px-3 py-1 text-sm disabled:opacity-50 dark:border-gray-600"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {isLoading && (
        <div className="py-12 text-center text-gray-500 dark:text-gray-400">Loading...</div>
      )}
    </div>
  )
}
