import { useState, useMemo, useCallback } from 'react'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/auth_store'
import { useSchedulerStore } from '../stores/scheduler_store'
import { useToast } from '../components/toast/toast_context'
import ConfirmModal from '../components/confirm_modal'
import {
  getMyBookings,
  cancelGroup,
  cancelBooking,
  getFavorites,
  createFavorite,
  deleteFavorite,
} from '../api/endpoints/bookings'
import type { Booking, BookingFavorite, BookingStatus } from '../types/booking'

// --- Helpers ---

type FilterTab = 'ALL' | 'ACTIVE' | 'PAST'

interface BookingGroup {
  grouped_booking_id: string
  bookings: Booking[]
  status: BookingStatus
  is_collaborator: boolean
  collaborators: string[]
  devices: { id: number; name: string; device_type: string; dates: string[] }[]
  date_range: string
  first_date: string
  last_date: string
  comment: string | null
  has_conflict: boolean
  created_at: string
}

const STATUS_PRIORITY: Record<string, number> = {
  CONFIRMED: 4,
  PENDING: 3,
  REJECTED: 2,
  EXPIRED: 1,
  CANCELLED: 0,
}

function status_badge_class(status: string): string {
  switch (status) {
    case 'PENDING':
      return 'bg-yellow-900/30 text-yellow-300 border-yellow-700/50'
    case 'CONFIRMED':
      return 'bg-emerald-900/30 text-emerald-300 border-emerald-700/50'
    case 'REJECTED':
      return 'bg-red-900/30 text-red-300 border-red-700/50'
    case 'CANCELLED':
      return 'bg-slate-700/30 text-slate-400 border-slate-600/50'
    case 'EXPIRED':
      return 'bg-slate-800/30 text-slate-500 border-slate-700/50'
    default:
      return 'bg-slate-800/30 text-slate-500 border-slate-700/50'
  }
}

function format_date(d: string): string {
  return new Date(d + 'T00:00:00').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

function format_date_full(d: string): string {
  return new Date(d + 'T00:00:00').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function collapse_dates(dates: string[]): string {
  if (dates.length === 0) return ''
  const sorted = [...dates].sort()
  if (sorted.length === 1) return format_date_full(sorted[0]!)

  const ranges: { start: string; end: string }[] = []
  let start = sorted[0]!
  let end = sorted[0]!

  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(end + 'T00:00:00')
    const curr = new Date(sorted[i]! + 'T00:00:00')
    const diff = (curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24)
    if (diff === 1) {
      end = sorted[i]!
    } else {
      ranges.push({ start, end })
      start = sorted[i]!
      end = sorted[i]!
    }
  }
  ranges.push({ start, end })

  return ranges
    .map((r) => {
      if (r.start === r.end) return format_date(r.start)
      return `${format_date(r.start)} – ${format_date(r.end)}`
    })
    .join(', ')
}

function group_bookings(bookings: Booking[]): BookingGroup[] {
  const map = new Map<string, Booking[]>()
  for (const b of bookings) {
    const list = map.get(b.grouped_booking_id) ?? []
    list.push(b)
    map.set(b.grouped_booking_id, list)
  }

  const groups: BookingGroup[] = []
  for (const [gid, bks] of map) {
    // Best status in the group
    const best_status = bks.reduce((best, b) => {
      return (STATUS_PRIORITY[b.status] ?? 0) > (STATUS_PRIORITY[best] ?? 0) ? b.status : best
    }, bks[0]!.status) as BookingStatus

    // Is collaborator if ALL bookings in group are collaborator
    const is_collaborator = bks.every((b) => b.is_collaborator)

    // Collect collaborators
    const collabs = new Set<string>()
    for (const b of bks) {
      if (b.collaborators) b.collaborators.forEach((c) => collabs.add(c))
    }

    // Group by device
    const device_map = new Map<number, { id: number; name: string; device_type: string; dates: string[] }>()
    for (const b of bks) {
      const existing = device_map.get(b.device.id)
      if (existing) {
        if (!existing.dates.includes(b.start_date)) existing.dates.push(b.start_date)
      } else {
        device_map.set(b.device.id, {
          id: b.device.id,
          name: b.device.name,
          device_type: b.device.device_type,
          dates: [b.start_date],
        })
      }
    }

    const devices = Array.from(device_map.values())
    devices.forEach((d) => d.dates.sort())

    const all_dates = Array.from(new Set(bks.map((b) => b.start_date))).sort()

    groups.push({
      grouped_booking_id: gid,
      bookings: bks,
      status: best_status,
      is_collaborator,
      collaborators: Array.from(collabs),
      devices,
      date_range: collapse_dates(all_dates),
      first_date: all_dates[0]!,
      last_date: all_dates[all_dates.length - 1]!,
      comment: bks.find((b) => b.comment)?.comment ?? null,
      has_conflict: bks.some((b) => b.has_conflict),
      created_at: bks[0]!.created_at,
    })
  }

  // Sort: active first, then by date desc
  groups.sort((a, b) => {
    const a_active = ['PENDING', 'CONFIRMED'].includes(a.status) ? 1 : 0
    const b_active = ['PENDING', 'CONFIRMED'].includes(b.status) ? 1 : 0
    if (a_active !== b_active) return b_active - a_active
    return b.first_date.localeCompare(a.first_date)
  })

  return groups
}

// --- Components ---

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${status_badge_class(status)}`}
    >
      {status}
    </span>
  )
}

function GroupCard({
  group,
  on_cancel_group,
  on_cancel_booking,
  on_save_favorite,
  is_cancelling,
}: {
  group: BookingGroup
  on_cancel_group: (gid: string) => void
  on_cancel_booking: (id: number) => void
  on_save_favorite: (group: BookingGroup) => void
  is_cancelling: boolean
}) {
  const [expanded, set_expanded] = useState(false)
  const [confirm_action, set_confirm_action] = useState<{
    title: string
    message: string
    action: () => void
  } | null>(null)
  const is_active = ['PENDING', 'CONFIRMED'].includes(group.status)
  const can_cancel = is_active && !group.is_collaborator

  return (
    <div
      className={`rounded-lg border transition-colors ${
        group.has_conflict
          ? 'border-amber-700/50 bg-amber-950/20'
          : 'border-slate-700 bg-slate-800/50'
      }`}
    >
      {/* Card header */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            {/* Top row: ID + badges */}
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <span className="text-xs font-mono text-slate-500">
                #{group.grouped_booking_id.slice(0, 8).toUpperCase()}
              </span>
              <StatusBadge status={group.status} />
              {group.is_collaborator && (
                <span className="inline-flex items-center rounded-full border border-violet-700/50 bg-violet-900/30 px-2 py-0.5 text-[11px] font-semibold text-violet-300">
                  COLLABORATOR
                </span>
              )}
              {group.has_conflict && (
                <span className="inline-flex items-center rounded-full border border-amber-700/50 bg-amber-900/30 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                  CONFLICT
                </span>
              )}
            </div>

            {/* Date range */}
            <p className="text-sm font-medium text-white mb-1">{group.date_range}</p>

            {/* Devices summary */}
            <p className="text-xs text-slate-400">
              {group.devices.length} device{group.devices.length !== 1 ? 's' : ''}
              {' — '}
              {group.devices
                .slice(0, 3)
                .map((d) => d.name)
                .join(', ')}
              {group.devices.length > 3 && ` +${group.devices.length - 3} more`}
            </p>

            {/* Collaborators */}
            {group.collaborators.length > 0 && (
              <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                <span className="text-[11px] text-slate-500">with</span>
                {group.collaborators.map((c) => (
                  <span
                    key={c}
                    className="inline-flex items-center rounded-full bg-slate-700/50 border border-slate-600/50 px-2 py-0.5 text-[11px] text-slate-300"
                  >
                    @{c}
                  </span>
                ))}
              </div>
            )}

            {/* Comment */}
            {group.comment && (
              <p className="text-xs text-slate-500 mt-2 italic">"{group.comment}"</p>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {is_active && (
              <button
                type="button"
                onClick={() => on_save_favorite(group)}
                className="p-1.5 rounded-md text-slate-400 hover:text-yellow-400 hover:bg-slate-700/50 transition-colors"
                title="Save as favorite"
                aria-label="Save booking as favorite"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              </button>
            )}
            <button
              type="button"
              onClick={() => set_expanded(!expanded)}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-700/50 transition-colors"
              title={expanded ? 'Collapse' : 'Expand'}
              aria-label={expanded ? 'Collapse booking details' : 'Expand booking details'}
              aria-expanded={expanded}
            >
              <svg
                className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Expanded: device details + cancel buttons */}
      {expanded && (
        <div className="border-t border-slate-700/50 p-4 space-y-3">
          {group.devices.map((device) => {
            const device_bookings = group.bookings.filter(
              (b) => b.device.id === device.id && ['PENDING', 'CONFIRMED'].includes(b.status)
            )
            return (
              <div key={device.id} className="rounded-md border border-slate-700/50 bg-slate-800/30 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white">{device.name}</p>
                    <p className="text-[11px] text-slate-500">{device.device_type}</p>
                    <p className="text-xs text-slate-400 mt-1">{collapse_dates(device.dates)}</p>
                  </div>
                </div>
                {/* Individual day cancellation */}
                {is_active && device_bookings.length > 0 && !group.is_collaborator && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {device_bookings.map((b) => (
                      <button
                        key={b.id}
                        onClick={() =>
                          set_confirm_action({
                            title: 'Cancel Booking',
                            message: `Cancel ${device.name} on ${format_date_full(b.start_date)}?`,
                            action: () => on_cancel_booking(b.id),
                          })
                        }
                        disabled={is_cancelling}
                        className="inline-flex items-center gap-1 rounded border border-slate-600/50 bg-slate-700/30 px-2 py-1 text-[11px] text-slate-300 hover:border-red-600/50 hover:bg-red-900/20 hover:text-red-300 transition-colors disabled:opacity-50"
                        title={`Cancel ${b.start_date}`}
                        aria-label={`Cancel ${device.name} on ${b.start_date}`}
                      >
                        {format_date(b.start_date)}
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          })}

          {/* Cancel group button */}
          {can_cancel && (
            <button
              type="button"
              onClick={() =>
                set_confirm_action({
                  title: 'Cancel Entire Booking',
                  message: 'Cancel all bookings in this group? This cannot be undone.',
                  action: () => on_cancel_group(group.grouped_booking_id),
                })
              }
              disabled={is_cancelling}
              className="w-full rounded-lg border border-red-800/50 bg-red-900/20 px-4 py-2 text-sm font-medium text-red-400 hover:bg-red-900/40 hover:text-red-300 transition-colors disabled:opacity-50"
            >
              {is_cancelling ? 'Cancelling...' : 'Cancel Entire Booking'}
            </button>
          )}
        </div>
      )}

      {/* Themed confirmation modal */}
      {confirm_action && (
        <ConfirmModal
          title={confirm_action.title}
          message={confirm_action.message}
          confirm_label="Cancel Booking"
          variant="danger"
          on_confirm={() => {
            confirm_action.action()
            set_confirm_action(null)
          }}
          on_cancel={() => set_confirm_action(null)}
        />
      )}
    </div>
  )
}

function FavoriteCard({
  favorite,
  on_delete,
  on_book_again,
  is_deleting,
}: {
  favorite: BookingFavorite
  on_delete: (id: number) => void
  on_book_again: (favorite: BookingFavorite) => void
  is_deleting: boolean
}) {
  const [show_confirm, set_show_confirm] = useState(false)

  return (
    <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <svg className="w-4 h-4 text-yellow-400 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
            </svg>
            <h4 className="text-sm font-semibold text-white truncate">{favorite.name}</h4>
          </div>
          <p className="text-xs text-slate-400">
            {favorite.devices.length} device{favorite.devices.length !== 1 ? 's' : ''}
            {' — '}
            {favorite.devices
              .slice(0, 4)
              .map((d) => d.name)
              .join(', ')}
            {favorite.devices.length > 4 && ` +${favorite.devices.length - 4} more`}
          </p>
          <div className="flex flex-wrap gap-1 mt-2">
            {favorite.devices.map((d) => (
              <span
                key={d.id}
                className="inline-flex items-center rounded bg-slate-700/50 border border-slate-600/30 px-1.5 py-0.5 text-[10px] text-slate-300"
              >
                {d.name}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            type="button"
            onClick={() => on_book_again(favorite)}
            className="rounded-md px-3 py-1.5 text-xs font-medium text-white transition-colors hover:brightness-110"
            style={{ backgroundColor: 'var(--accent)' }}
            title="Book these devices again"
            aria-label={`Book ${favorite.name} again`}
          >
            Book Again
          </button>
          <button
            type="button"
            onClick={() => set_show_confirm(true)}
            disabled={is_deleting}
            className="p-1.5 rounded-md text-slate-500 hover:text-red-400 hover:bg-red-900/20 transition-colors disabled:opacity-50"
            title="Delete favorite"
            aria-label={`Delete favorite ${favorite.name}`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>

      {show_confirm && (
        <ConfirmModal
          title="Delete Favorite"
          message={`Delete favorite "${favorite.name}"? This cannot be undone.`}
          confirm_label="Delete"
          variant="danger"
          on_confirm={() => {
            on_delete(favorite.id)
            set_show_confirm(false)
          }}
          on_cancel={() => set_show_confirm(false)}
        />
      )}
    </div>
  )
}

function SaveFavoriteModal({
  group,
  on_save,
  on_close,
  is_saving,
}: {
  group: BookingGroup
  on_save: (name: string, device_ids: number[]) => void
  on_close: () => void
  is_saving: boolean
}) {
  const [name, set_name] = useState('')
  const device_ids = group.devices.map((d) => d.id)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={on_close}
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-fav-title"
    >
      <div
        className="w-full max-w-md rounded-lg border border-slate-700 bg-slate-800 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5">
          <h3 id="save-fav-title" className="text-lg font-semibold text-white mb-4">Save as Favorite</h3>
          <div className="mb-4">
            <label htmlFor="fav-name" className="block text-sm font-medium text-slate-300 mb-1.5">
              Name
            </label>
            <input
              id="fav-name"
              type="text"
              value={name}
              onChange={(e) => set_name(e.target.value)}
              placeholder="e.g. My Standard Test Setup"
              className="w-full px-3 py-2 rounded-lg text-sm bg-slate-900 border border-slate-600 text-white placeholder-slate-500 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 outline-none transition-all"
              autoFocus
            />
          </div>
          <div className="mb-4">
            <p className="text-sm text-slate-400 mb-2">
              {device_ids.length} device{device_ids.length !== 1 ? 's' : ''} will be saved:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {group.devices.map((d) => (
                <span
                  key={d.id}
                  className="inline-flex items-center rounded bg-slate-700/50 border border-slate-600/30 px-2 py-0.5 text-xs text-slate-300"
                >
                  {d.name}
                </span>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={on_close}
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => on_save(name.trim() || 'Untitled', device_ids)}
              disabled={is_saving}
              className="rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {is_saving ? 'Saving...' : 'Save Favorite'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// --- Main Page ---

export default function MyBookingsPage() {
  const user = useAuthStore((s) => s.user)
  const set_device_ids = useSchedulerStore((s) => s.set_device_ids)
  const set_search_query = useSchedulerStore((s) => s.set_search_query)
  const set_device_types = useSchedulerStore((s) => s.set_device_types)
  const set_active_favorite = useSchedulerStore((s) => s.set_active_favorite)
  const navigate = useNavigate()
  const query_client = useQueryClient()
  const { addToast } = useToast()

  const [filter_tab, set_filter_tab] = useState<FilterTab>('ALL')
  const [search, set_search] = useState('')
  const [saving_group, set_saving_group] = useState<BookingGroup | null>(null)

  // Fetch bookings
  const { data: bookings = [], isLoading, isError } = useQuery({
    queryKey: ['my-bookings'],
    queryFn: getMyBookings,
    staleTime: 15_000,
  })

  // Fetch favorites
  const { data: favorites = [], isLoading: favorites_loading } = useQuery({
    queryKey: ['favorites'],
    queryFn: getFavorites,
    staleTime: 30_000,
  })

  // Mutations
  const cancel_group_mutation = useMutation({
    mutationFn: cancelGroup,
    onSuccess: () => {
      query_client.invalidateQueries({ queryKey: ['my-bookings'] })
      query_client.invalidateQueries({ queryKey: ['bookings'] })
      addToast('success', 'Booking group cancelled')
    },
    onError: () => {
      addToast('error', 'Failed to cancel booking group')
    },
  })

  const cancel_booking_mutation = useMutation({
    mutationFn: cancelBooking,
    onSuccess: () => {
      query_client.invalidateQueries({ queryKey: ['my-bookings'] })
      query_client.invalidateQueries({ queryKey: ['bookings'] })
      addToast('success', 'Booking cancelled')
    },
    onError: () => {
      addToast('error', 'Failed to cancel booking')
    },
  })

  const create_favorite_mutation = useMutation({
    mutationFn: ({ name, device_ids }: { name: string; device_ids: number[] }) =>
      createFavorite(name, device_ids),
    onSuccess: () => {
      query_client.invalidateQueries({ queryKey: ['favorites'] })
      set_saving_group(null)
      addToast('success', 'Favorite saved')
    },
    onError: () => {
      addToast('error', 'Failed to save favorite')
    },
  })

  const delete_favorite_mutation = useMutation({
    mutationFn: deleteFavorite,
    onSuccess: () => {
      query_client.invalidateQueries({ queryKey: ['favorites'] })
      addToast('success', 'Favorite deleted')
    },
    onError: () => {
      addToast('error', 'Failed to delete favorite')
    },
  })

  // Group bookings
  const groups = useMemo(() => group_bookings(bookings), [bookings])

  // Filter groups
  const filtered_groups = useMemo(() => {
    let result = groups

    if (filter_tab === 'ACTIVE') {
      result = result.filter((g) => ['PENDING', 'CONFIRMED'].includes(g.status))
    } else if (filter_tab === 'PAST') {
      result = result.filter((g) => ['CANCELLED', 'EXPIRED', 'REJECTED'].includes(g.status))
    }

    if (search.trim()) {
      const term = search.toLowerCase()
      result = result.filter((g) =>
        g.devices.some(
          (d) =>
            d.name.toLowerCase().includes(term) ||
            d.device_type.toLowerCase().includes(term)
        )
      )
    }

    return result
  }, [groups, filter_tab, search])

  // Stats
  const active_count = useMemo(
    () => groups.filter((g) => ['PENDING', 'CONFIRMED'].includes(g.status)).length,
    [groups]
  )
  const pending_count = useMemo(
    () => groups.filter((g) => g.status === 'PENDING').length,
    [groups]
  )

  const handle_book_again = useCallback(
    (fav: BookingFavorite) => {
      // Clear other filters so only favorite devices show
      set_search_query('')
      set_device_types([])
      set_device_ids(fav.device_ids)
      set_active_favorite({ device_ids: fav.device_ids, name: fav.name })
      navigate('/scheduler')
    },
    [set_search_query, set_device_types, set_device_ids, set_active_favorite, navigate]
  )

  const handle_save_favorite = useCallback(
    (name: string, device_ids: number[]) => {
      create_favorite_mutation.mutate({ name, device_ids })
    },
    [create_favorite_mutation]
  )

  const tabs: { key: FilterTab; label: string; count?: number }[] = [
    { key: 'ALL', label: 'All', count: groups.length },
    { key: 'ACTIVE', label: 'Active', count: active_count },
    { key: 'PAST', label: 'Past' },
  ]

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto px-6 py-6">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-xl font-bold text-white tracking-tight">My Bookings</h1>
          <p className="text-sm text-slate-400 mt-1">
            {active_count > 0
              ? `${active_count} active booking${active_count !== 1 ? 's' : ''}${pending_count > 0 ? `, ${pending_count} pending approval` : ''}`
              : 'No active bookings'}
          </p>
        </div>

        {/* Favorites section */}
        {favorites.length > 0 && (
          <div className="mb-8">
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">
              Favorites
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {favorites.map((fav) => (
                <FavoriteCard
                  key={fav.id}
                  favorite={fav}
                  on_delete={(id) => delete_favorite_mutation.mutate(id)}
                  on_book_again={handle_book_again}
                  is_deleting={delete_favorite_mutation.isPending}
                />
              ))}
            </div>
          </div>
        )}

        {/* Filter tabs + search */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-1" role="tablist" aria-label="Booking filters">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                role="tab"
                aria-selected={filter_tab === tab.key}
                onClick={() => set_filter_tab(tab.key)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  filter_tab === tab.key
                    ? 'text-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
                style={filter_tab === tab.key ? { backgroundColor: 'var(--accent)' } : undefined}
              >
                {tab.label}
                {tab.count != null && (
                  <span className={`ml-1.5 ${filter_tab === tab.key ? 'text-white/70' : 'text-slate-500'}`}>
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>
          <input
            type="text"
            placeholder="Search devices..."
            value={search}
            onChange={(e) => set_search(e.target.value)}
            aria-label="Search bookings by device name"
            className="w-48 px-3 py-1.5 rounded-lg text-sm bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:border-sky-500 focus:ring-1 focus:ring-sky-500/20 outline-none transition-all"
          />
        </div>

        {/* Loading */}
        {isLoading && (
          <div className="py-16 text-center text-slate-500">
            <svg className="animate-spin w-6 h-6 mx-auto mb-2 text-slate-400" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Loading bookings...
          </div>
        )}

        {/* Error */}
        {isError && (
          <div className="rounded-lg border border-red-800/50 bg-red-900/20 px-4 py-3 text-sm text-red-400">
            Failed to load bookings.
          </div>
        )}

        {/* Empty state */}
        {!isLoading && !isError && filtered_groups.length === 0 && (
          <div className="rounded-lg border border-slate-700 bg-slate-800/50 py-16 text-center">
            <svg className="w-12 h-12 mx-auto mb-3 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
            <p className="text-sm text-slate-500">
              {search.trim()
                ? 'No bookings match your search.'
                : filter_tab === 'ACTIVE'
                ? 'No active bookings.'
                : filter_tab === 'PAST'
                ? 'No past bookings.'
                : 'No bookings yet. Head to the Scheduler to book devices.'}
            </p>
            {!search.trim() && filter_tab === 'ALL' && (
              <button
                onClick={() => navigate('/scheduler')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors hover:brightness-110"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Go to Scheduler
              </button>
            )}
          </div>
        )}

        {/* Booking groups */}
        {filtered_groups.length > 0 && (
          <div className="space-y-3">
            {filtered_groups.map((group) => (
              <GroupCard
                key={group.grouped_booking_id}
                group={group}
                on_cancel_group={(gid) => cancel_group_mutation.mutate(gid)}
                on_cancel_booking={(id) => cancel_booking_mutation.mutate(id)}
                on_save_favorite={set_saving_group}
                is_cancelling={cancel_group_mutation.isPending || cancel_booking_mutation.isPending}
              />
            ))}
          </div>
        )}
      </div>

      {/* Save favorite modal */}
      {saving_group && (
        <SaveFavoriteModal
          group={saving_group}
          on_save={handle_save_favorite}
          on_close={() => set_saving_group(null)}
          is_saving={create_favorite_mutation.isPending}
        />
      )}
    </div>
  )
}
