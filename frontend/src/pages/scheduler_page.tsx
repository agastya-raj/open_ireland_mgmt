import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '../stores/auth_store'
import { useSchedulerStore } from '../stores/scheduler_store'
import { getSchedulerDevices } from '../api/endpoints/devices'
import { getWeekBookings, getRangeBookings } from '../api/endpoints/bookings'
import { get_monday, format_iso_date } from '../utils/date'
import TimelinePanel from '../features/scheduler/components/timeline_panel'
import FiltersPanel from '../features/scheduler/components/filters_panel'
import BookingCartPanel from '../features/scheduler/components/booking_cart_panel'
import type { SchedulerDevice } from '../types/device'
import type { Booking } from '../types/booking'

export default function SchedulerPage() {
  const user = useAuthStore((s) => s.user)
  const { filters, timeline, ui } = useSchedulerStore()
  const [show_sidebar, set_show_sidebar] = useState(true)
  const [show_cart, set_show_cart] = useState(true)

  // Compute week start for bookings query
  const week_start = useMemo(() => {
    const monday = get_monday(new Date())
    monday.setDate(monday.getDate() + timeline.current_week_offset * 7)
    return format_iso_date(monday)
  }, [timeline.current_week_offset])

  // Determine if we need a range query (date_range spans > 7 days)
  const range_query = useMemo(() => {
    const { start, end } = ui.date_range
    if (!start || !end) return null
    const diff = (new Date(end).getTime() - new Date(start).getTime()) / (1000 * 60 * 60 * 24)
    if (diff > 7) return { start, end }
    return null
  }, [ui.date_range])

  // Fetch devices (shared query key with TimelinePanel — React Query deduplicates)
  const { data: raw_devices = [], isLoading: devices_loading, error: devices_error } = useQuery({
    queryKey: ['scheduler-devices'],
    queryFn: getSchedulerDevices,
    staleTime: 60_000,
  })

  // Fetch bookings (shared query key with TimelinePanel — React Query deduplicates)
  const { data: week_data } = useQuery({
    queryKey: range_query ? ['bookings', 'range', range_query.start, range_query.end] : ['bookings', week_start],
    queryFn: () => range_query ? getRangeBookings(range_query.start, range_query.end) : getWeekBookings(week_start),
    staleTime: 15_000,
  })

  const bookings: Booking[] = useMemo(() => {
    if (!week_data?.slots) return []
    return Object.values(week_data.slots).flat()
  }, [week_data])

  // Build filtered device list for the filters panel display
  const filtered_devices = useMemo<SchedulerDevice[]>(() => {
    let filtered = [...raw_devices]
    const trimmed = filters.search_query?.trim().toLowerCase() ?? ''

    if (trimmed) {
      filtered = filtered.filter((d) =>
        d.name?.toLowerCase().includes(trimmed) ||
        d.device_type?.name?.toLowerCase().includes(trimmed) ||
        d.mgmt_ip?.toLowerCase().includes(trimmed) ||
        d.polatis_name?.toLowerCase().includes(trimmed)
      )
    }

    if (filters.device_types.length > 0) {
      filtered = filtered.filter((d) => filters.device_types.includes(d.device_type?.name ?? ''))
    }

    if (filters.device_ids.length > 0) {
      filtered = filtered.filter((d) => filters.device_ids.includes(d.id))
    }

    const groups: Record<string, SchedulerDevice> = {}
    filtered.forEach((d) => {
      const type = d.device_type?.name ?? 'Other'
      const key = `${type}::${d.name}`
      if (!groups[key]) {
        groups[key] = {
          id: d.id,
          ids: [d.id],
          name: d.name,
          device_type_name: type,
          mgmt_ip: d.mgmt_ip,
          polatis_name: d.polatis_name,
          status: d.status,
        }
      } else {
        groups[key]!.ids.push(d.id)
      }
    })

    return Object.values(groups).sort((a, b) => a.name.localeCompare(b.name))
  }, [raw_devices, filters.search_query, filters.device_types, filters.device_ids])

  return (
    <div className="h-full flex overflow-hidden">
      {/* Sidebar toggle (when hidden) */}
      {!show_sidebar && (
        <button
          type="button"
          onClick={() => set_show_sidebar(true)}
          className="flex-shrink-0 flex items-center justify-center w-10 border-r border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          title="Show Sidebar"
          aria-label="Show sidebar"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 6L14 12L8 18" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6L18 12L12 18" />
          </svg>
        </button>
      )}

      {/* Filters sidebar */}
      {show_sidebar && (
        <div className="flex-shrink-0 w-72 xl:w-80">
          <FiltersPanel
            devices={filtered_devices}
            is_loading={devices_loading}
            error={devices_error as Error | null}
            username={user?.username ?? null}
            on_hide_sidebar={() => set_show_sidebar(false)}
          />
        </div>
      )}

      {/* Timeline (center, takes remaining space) */}
      <div className="flex-1 min-w-0">
        <TimelinePanel username={user?.username ?? null} />
      </div>

      {/* Cart toggle (when hidden) */}
      {!show_cart && (
        <button
          type="button"
          onClick={() => set_show_cart(true)}
          className="flex-shrink-0 flex items-center justify-center w-10 border-l border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          title="Show Booking Cart"
          aria-label="Show booking cart"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M16 6L10 12L16 18" />
          </svg>
        </button>
      )}

      {/* Booking cart */}
      {show_cart && (
        <div className="flex-shrink-0 w-80 xl:w-96">
          <BookingCartPanel
            user_id={user?.id ?? null}
            username={user?.username ?? null}
            devices={filtered_devices}
            bookings={bookings}
            on_hide_cart={() => set_show_cart(false)}
          />
        </div>
      )}
    </div>
  )
}
