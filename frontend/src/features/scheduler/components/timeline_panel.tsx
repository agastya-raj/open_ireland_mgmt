import { useMemo, useEffect, useState } from 'react'
import Fuse from 'fuse.js'
import { useQuery } from '@tanstack/react-query'
import { useSchedulerStore } from '../../../stores/scheduler_store'
import { getSchedulerDevices } from '../../../api/endpoints/devices'
import { getWeekBookings, getRangeBookings } from '../../../api/endpoints/bookings'
import TimelineGrid from './timeline_grid'
import { get_monday, format_iso_date } from '../../../utils/date'
import type { InventoryDevice, SchedulerDevice } from '../../../types/device'
import type { Booking } from '../../../types/booking'

interface Props {
  username: string | null
}

export default function TimelinePanel({ username }: Props) {
  const { filters, timeline, ui, set_week_start } = useSchedulerStore()
  const { search_query = '', device_types: filter_types = [], device_ids: filter_ids = [] } = filters
  const trimmed_query = search_query.trim()

  // Compute current week start from offset
  const current_week_start = useMemo(() => {
    const monday = get_monday(new Date())
    monday.setDate(monday.getDate() + timeline.current_week_offset * 7)
    return monday
  }, [timeline.current_week_offset])

  useEffect(() => {
    set_week_start(format_iso_date(current_week_start))
  }, [current_week_start, set_week_start])

  const week_start = format_iso_date(current_week_start)

  // Determine if we need a range query (date_range spans > 7 days)
  const range_query = useMemo(() => {
    const { start, end } = ui.date_range
    if (!start || !end) return null
    const diff = (new Date(end).getTime() - new Date(start).getTime()) / (1000 * 60 * 60 * 24)
    if (diff > 7) return { start, end }
    return null
  }, [ui.date_range])

  // Fetch devices
  const { data: raw_devices = [], isLoading: devices_loading, error: devices_error } = useQuery({
    queryKey: ['scheduler-devices'],
    queryFn: getSchedulerDevices,
    staleTime: 60_000,
  })

  // Fetch bookings — use range endpoint when date span > 7 days
  const { data: week_data, isLoading: bookings_loading, isFetching: bookings_fetching } = useQuery({
    queryKey: range_query ? ['bookings', 'range', range_query.start, range_query.end] : ['bookings', week_start],
    queryFn: () => range_query ? getRangeBookings(range_query.start, range_query.end) : getWeekBookings(week_start),
    staleTime: 15_000,
  })

  // Flatten slots into a flat Booking array
  const bookings: Booking[] = useMemo(() => {
    if (!week_data?.slots) return []
    return Object.values(week_data.slots).flat()
  }, [week_data])

  const is_loading_bookings = bookings_loading
  const is_fetching_bookings = bookings_fetching

  // Stabilize bookings during refetch
  const [stable_bookings, set_stable_bookings] = useState<Booking[]>([])
  useEffect(() => {
    if (!is_loading_bookings && !is_fetching_bookings && bookings !== undefined) {
      set_stable_bookings(bookings)
    }
  }, [bookings, is_loading_bookings, is_fetching_bookings])
  const effective_bookings = (is_loading_bookings || is_fetching_bookings) ? stable_bookings : bookings

  // Fuzzy search index
  const fuse = useMemo(() => {
    if (raw_devices.length === 0) return null
    return new Fuse(raw_devices, {
      includeScore: true,
      threshold: 0.4,
      ignoreLocation: true,
      minMatchCharLength: 2,
      distance: 150,
      keys: [
        { name: 'name', weight: 0.5 },
        { name: 'polatis_name', weight: 0.3 },
        { name: 'device_type.name', weight: 0.2 },
        { name: 'mgmt_ip', weight: 0.2 },
      ],
    })
  }, [raw_devices])

  // Filter, group, and convert to SchedulerDevice[]
  const filtered_devices = useMemo<SchedulerDevice[]>(() => {
    let filtered: InventoryDevice[] = [...raw_devices]

    // Search filter
    if (trimmed_query) {
      if (fuse) {
        const results = fuse.search(trimmed_query)
        const seen = new Set<number>()
        filtered = []
        results.forEach(({ item }) => {
          if (!seen.has(item.id)) { seen.add(item.id); filtered.push(item) }
        })
      } else {
        const q = trimmed_query.toLowerCase()
        filtered = filtered.filter((d) =>
          d.name?.toLowerCase().includes(q) ||
          d.device_type?.name?.toLowerCase().includes(q) ||
          d.mgmt_ip?.toLowerCase().includes(q) ||
          d.polatis_name?.toLowerCase().includes(q)
        )
      }
    }

    // Device type filter
    if (filter_types.length > 0) {
      filtered = filtered.filter((d) => filter_types.includes(d.device_type?.name ?? ''))
    }

    // Device ID filter
    if (filter_ids.length > 0) {
      filtered = filtered.filter((d) => filter_ids.includes(d.id))
    }

    // Group by type+name (collapse duplicates with same name)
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
        if (d.status === 'IN_MAINTENANCE') groups[key]!.status = 'IN_MAINTENANCE'
      }
    })

    return Object.values(groups).sort((a, b) => a.name.localeCompare(b.name))
  }, [raw_devices, trimmed_query, filter_types, filter_ids, fuse])

  if (devices_error) {
    return (
      <div className="h-full glass-panel flex-1 flex flex-col">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Timeline</h2>
        </div>
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="text-sm text-red-600 dark:text-red-400">Error loading devices: {(devices_error as Error).message}</div>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full glass-panel flex-1 flex flex-col overflow-hidden">
      {devices_loading || is_loading_bookings ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-pulse space-y-4 w-full max-w-md px-4">
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mx-auto" />
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mx-auto" />
            <div className="space-y-2">
              <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded" />
              <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded" />
              <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded" />
            </div>
          </div>
        </div>
      ) : filtered_devices.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <p className="text-gray-500 dark:text-gray-400 mb-2">No devices found</p>
            <p className="text-sm text-gray-400 dark:text-gray-500">
              {trimmed_query || filter_types.length > 0 || filter_ids.length > 0 ? 'Try adjusting your filters' : 'No devices available'}
            </p>
          </div>
        </div>
      ) : (
        <TimelineGrid
          devices={filtered_devices}
          selected_date={current_week_start}
          bookings={effective_bookings}
          current_username={username}
          is_loading={devices_loading || is_loading_bookings || is_fetching_bookings}
        />
      )}
    </div>
  )
}
