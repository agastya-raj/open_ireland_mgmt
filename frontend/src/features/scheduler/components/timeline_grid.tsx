import { useMemo, useState, useCallback, useRef, useEffect } from 'react'
import { useBookingSelectionStore } from '../../../stores/booking_selection_store'
import { useSchedulerStore } from '../../../stores/scheduler_store'
import { find_conflicts } from '../utils/conflict_detection'
import { is_past_date, format_iso_date, get_monday } from '../../../utils/date'
import { get_panel_background_color, get_booked_cell_background_color, get_booked_cell_border_color } from '../../../utils/dark_mode'
import type { SchedulerDevice } from '../../../types/device'
import type { Booking } from '../../../types/booking'

const DAYS_IN_WEEK = 7
const CELL_WIDTH = 100
const DEVICE_NAME_WIDTH = 220
const ROW_HEIGHT = 60
const GROUP_HEADER_HEIGHT = 40
const HEADER_HEIGHT = 50

const INACTIVE_STATUSES = new Set(['CANCELLED', 'EXPIRED', 'REJECTED'])
const CONFIRMED_STATUSES = new Set(['CONFIRMED'])
const PENDING_STATUSES = new Set(['PENDING'])

type CellState = 'past' | 'available' | 'selected' | 'conflicting' | 'ownedPending' | 'ownedConfirmed' | 'booked' | 'newlyConfirmed'

interface DayColumn {
  date: string
  label: string
  full_label: string
}

interface BookingInfo {
  booking: Booking
  owner_username: string
  collaborators: string[]
  status: string
}

interface Props {
  devices: SchedulerDevice[]
  selected_date: Date
  bookings: Booking[]
  current_username: string | null
  is_loading?: boolean
}

export default function TimelineGrid({ devices, selected_date, bookings = [], current_username, is_loading = false }: Props) {
  const toggle_day = useBookingSelectionStore((s) => s.toggle_day)
  const is_day_selected = useBookingSelectionStore((s) => s.is_day_selected)
  const get_day_key = useBookingSelectionStore((s) => s.get_day_key)
  const get_selections = useBookingSelectionStore((s) => s.get_selections)
  const selected_slots = useBookingSelectionStore((s) => s.selected_slots)
  const selected_devices = useBookingSelectionStore((s) => s.selected_devices)
  const toggle_device = useBookingSelectionStore((s) => s.toggle_device)
  const add_device_dates = useBookingSelectionStore((s) => s.add_device_dates)
  const { navigate_week, timeline, ui } = useSchedulerStore()
  const filters = useSchedulerStore((s) => s.filters)

  const [conflicts, set_conflicts] = useState<Set<string>>(new Set())
  const [collapsed_groups, set_collapsed_groups] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem('scheduler_collapsedGroups')
      return saved ? new Set(JSON.parse(saved) as string[]) : new Set()
    } catch { return new Set() }
  })
  const [is_dragging, set_is_dragging] = useState(false)
  const [drag_start, set_drag_start] = useState<{ device_id: number; date: string } | null>(null)
  const [drag_end, set_drag_end] = useState<{ device_id: number; date: string } | null>(null)
  const has_dragged_ref = useRef(false)

  const container_ref = useRef<HTMLDivElement>(null)
  const scroll_ref = useRef<HTMLDivElement>(null)

  const [panel_bg, set_panel_bg] = useState(() => get_panel_background_color())
  const [booked_bg, set_booked_bg] = useState(() => get_booked_cell_background_color())
  const [booked_border, set_booked_border] = useState(() => get_booked_cell_border_color())

  useEffect(() => {
    const update = () => {
      set_panel_bg(get_panel_background_color())
      set_booked_bg(get_booked_cell_background_color())
      set_booked_border(get_booked_cell_border_color())
    }
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] })
    return () => observer.disconnect()
  }, [])

  const newly_confirmed = ui.newly_confirmed_days
  const has_active_filters = Boolean(filters.search_query?.trim()) || filters.device_types.length > 0 || filters.device_ids.length > 0

  // Generate day columns
  const week_days = useMemo<DayColumn[]>(() => {
    const days: DayColumn[] = []
    if (ui.date_range.start && ui.date_range.end) {
      const start = new Date(ui.date_range.start)
      const end = new Date(ui.date_range.end)
      const current = new Date(start)
      while (current <= end) {
        days.push({
          date: format_iso_date(current),
          label: current.toLocaleDateString('en-US', { weekday: 'short' }),
          full_label: current.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        })
        current.setDate(current.getDate() + 1)
      }
      return days
    }
    const start = selected_date ? new Date(selected_date) : new Date()
    const monday = get_monday(start)
    for (let i = 0; i < DAYS_IN_WEEK; i++) {
      const day = new Date(monday)
      day.setDate(monday.getDate() + i)
      days.push({
        date: format_iso_date(day),
        label: day.toLocaleDateString('en-US', { weekday: 'short' }),
        full_label: day.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
      })
    }
    return days
  }, [selected_date, ui.date_range.start, ui.date_range.end])

  // Group devices by type
  const devices_by_type = useMemo(() => {
    const groups: Record<string, SchedulerDevice[]> = {}
    devices.forEach((d) => {
      const type = d.device_type_name || 'Other'
      if (!groups[type]) groups[type] = []
      groups[type]!.push(d)
    })
    return groups
  }, [devices])

  const device_types = useMemo(() => Object.keys(devices_by_type).sort(), [devices_by_type])

  const all_collapsed = useMemo(
    () => device_types.length > 0 && device_types.every((t) => collapsed_groups.has(t)),
    [device_types, collapsed_groups]
  )

  const toggle_collapse_all = useCallback(() => {
    set_collapsed_groups((prev) => {
      const next = new Set(prev)
      if (device_types.every((t) => next.has(t))) next.clear()
      else device_types.forEach((t) => next.add(t))
      try { localStorage.setItem('scheduler_collapsedGroups', JSON.stringify([...next])) } catch { /* */ }
      return next
    })
  }, [device_types])

  const toggle_group = useCallback((type: string) => {
    set_collapsed_groups((prev) => {
      const next = new Set(prev)
      if (next.has(type)) next.delete(type)
      else next.add(type)
      try { localStorage.setItem('scheduler_collapsedGroups', JSON.stringify([...next])) } catch { /* */ }
      return next
    })
  }, [])

  const visible_devices = useMemo(() => {
    const result: SchedulerDevice[] = []
    device_types.forEach((type) => {
      if (!has_active_filters && collapsed_groups.has(type)) return
      result.push(...(devices_by_type[type] || []))
    })
    return result
  }, [devices_by_type, device_types, collapsed_groups, has_active_filters])

  const show_today_button = timeline.current_week_offset !== 0
  const show_collapsed_notice = !has_active_filters && visible_devices.length === 0 && device_types.length > 0

  // Build booked days map
  const booked_days = useMemo(() => {
    const map = new Map<string, BookingInfo>()
    const id_to_display = new Map<number, number>()
    devices.forEach((d) => d.ids.forEach((id) => id_to_display.set(id, d.id)))

    bookings.forEach((b) => {
      if (INACTIVE_STATUSES.has(b.status)) return
      const display_id = id_to_display.get(b.device.id)
      if (display_id === undefined) return
      const key = `${display_id}-${b.start_date}`
      const existing = map.get(key)
      if (!existing || (existing.booking.is_collaborator && !b.is_collaborator)) {
        map.set(key, {
          booking: b,
          owner_username: b.user.username,
          collaborators: b.collaborators?.filter(Boolean) ?? [],
          status: b.status,
        })
      }
    })
    return map
  }, [bookings, devices])

  // Conflict detection
  const selections = useMemo(() => get_selections(), [selected_slots, get_selections])

  useEffect(() => {
    const date_set = new Set(week_days.map((d) => d.date))
    const week_selections = selections.filter((s) => date_set.has(s.date))
    if (week_selections.length > 0 && bookings.length > 0) {
      const keys = find_conflicts(week_selections, bookings, { current_username })
      set_conflicts(new Set(keys))
    } else {
      set_conflicts(new Set())
    }
  }, [selections, bookings, week_days, current_username])

  const get_cell_state = useCallback((device_id: number, date: string): CellState => {
    const key = get_day_key(device_id, date)
    if (is_past_date(date)) return 'past'
    if (newly_confirmed.has(key)) return 'newlyConfirmed'
    if (is_day_selected(device_id, date)) {
      return conflicts.has(key) ? 'conflicting' : 'selected'
    }
    if (booked_days.has(key)) {
      const info = booked_days.get(key)!
      const owner = info.owner_username.toLowerCase()
      const current = current_username?.toLowerCase() ?? ''
      const is_owner = current && owner === current
      const is_collab = info.collaborators.some((c) => c.toLowerCase() === current)
      if (is_owner || is_collab) {
        if (CONFIRMED_STATUSES.has(info.status)) return 'ownedConfirmed'
        if (PENDING_STATUSES.has(info.status)) return 'ownedPending'
      }
      return 'booked'
    }
    return 'available'
  }, [is_day_selected, booked_days, conflicts, newly_confirmed, current_username, get_day_key])

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'ArrowLeft' && (e.altKey || !e.ctrlKey)) { e.preventDefault(); navigate_week(-1) }
      if (e.key === 'ArrowRight' && (e.altKey || !e.ctrlKey)) { e.preventDefault(); navigate_week(1) }
      if (e.key === 'a' && e.ctrlKey) {
        e.preventDefault()
        visible_devices.forEach((d) => {
          week_days.forEach((day) => {
            if (!is_past_date(day.date) && !booked_days.has(get_day_key(d.id, day.date)) && !is_day_selected(d.id, day.date)) {
              toggle_day(d.id, day.date)
            }
          })
        })
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [navigate_week, visible_devices, week_days, booked_days, get_day_key, is_day_selected, toggle_day])

  // Drag handlers
  const handle_drag_start = useCallback((device_id: number, date: string) => {
    if (is_past_date(date) || booked_days.has(get_day_key(device_id, date))) return
    has_dragged_ref.current = false
    set_is_dragging(true)
    set_drag_start({ device_id, date })
    set_drag_end({ device_id, date })
  }, [booked_days, get_day_key])

  const handle_drag_over = useCallback((device_id: number, date: string) => {
    if (!is_dragging || !drag_start) return
    if (is_past_date(date) || booked_days.has(get_day_key(device_id, date))) return
    if (drag_start.device_id !== device_id || drag_start.date !== date) has_dragged_ref.current = true
    set_drag_end({ device_id, date })
  }, [is_dragging, drag_start, booked_days, get_day_key])

  const handle_drag_end = useCallback(() => {
    const was_drag = has_dragged_ref.current && is_dragging && drag_start && drag_end
    if (was_drag) {
      const si = visible_devices.findIndex((d) => d.id === drag_start!.device_id)
      const ei = visible_devices.findIndex((d) => d.id === drag_end!.device_id)
      const sdi = week_days.findIndex((d) => d.date === drag_start!.date)
      const edi = week_days.findIndex((d) => d.date === drag_end!.date)
      if (si >= 0 && ei >= 0 && sdi >= 0 && edi >= 0) {
        const d0 = Math.min(si, ei), d1 = Math.max(si, ei)
        const t0 = Math.min(sdi, edi), t1 = Math.max(sdi, edi)
        for (let d = d0; d <= d1; d++) {
          for (let t = t0; t <= t1; t++) {
            const dev = visible_devices[d]!
            const date = week_days[t]!.date
            if (!is_past_date(date) && !booked_days.has(get_day_key(dev.id, date)) && !is_day_selected(dev.id, date)) {
              toggle_day(dev.id, date)
            }
          }
        }
      }
    } else if (is_dragging && drag_start) {
      if (!is_past_date(drag_start.date) && !booked_days.has(get_day_key(drag_start.device_id, drag_start.date))) {
        toggle_day(drag_start.device_id, drag_start.date)
      }
    }
    set_is_dragging(false)
    set_drag_start(null)
    set_drag_end(null)
    has_dragged_ref.current = false
  }, [is_dragging, drag_start, drag_end, visible_devices, week_days, booked_days, get_day_key, is_day_selected, toggle_day])

  const is_in_drag_range = useCallback((device_id: number, date: string): boolean => {
    if (!is_dragging || !drag_start || !drag_end) return false
    const di = visible_devices.findIndex((d) => d.id === device_id)
    const ti = week_days.findIndex((d) => d.date === date)
    const si = visible_devices.findIndex((d) => d.id === drag_start.device_id)
    const ei = visible_devices.findIndex((d) => d.id === drag_end.device_id)
    const sti = week_days.findIndex((d) => d.date === drag_start.date)
    const eti = week_days.findIndex((d) => d.date === drag_end.date)
    if (di < 0 || ti < 0 || si < 0 || ei < 0 || sti < 0 || eti < 0) return false
    return di >= Math.min(si, ei) && di <= Math.max(si, ei) && ti >= Math.min(sti, eti) && ti <= Math.max(sti, eti)
  }, [is_dragging, drag_start, drag_end, visible_devices, week_days])

  const get_cell_classes = (state: CellState, in_drag: boolean): string => {
    let cls = 'flex-1 border transition-colors duration-100 rounded-md '
    switch (state) {
      case 'past': cls += 'bg-slate-100 dark:bg-slate-800/60 opacity-40 cursor-not-allowed border-slate-200 dark:border-slate-700 pattern-diagonal-lines'; break
      case 'newlyConfirmed': cls += 'bg-emerald-400 dark:bg-emerald-500 animate-pulse cursor-not-allowed border-emerald-500 dark:border-emerald-600 shadow-sm'; break
      case 'selected': cls += 'cursor-pointer shadow-sm border-transparent'; break
      case 'conflicting': cls += 'bg-red-500 dark:bg-red-500 hover:bg-red-600 dark:hover:bg-red-600 cursor-pointer border-red-600 dark:border-red-600 shadow-sm'; break
      case 'ownedPending': cls += 'bg-amber-300 dark:bg-amber-500 cursor-not-allowed border-amber-400 dark:border-amber-600 shadow-sm pattern-diagonal-lines'; break
      case 'ownedConfirmed': cls += 'bg-emerald-500 dark:bg-emerald-600 cursor-not-allowed border-emerald-600 dark:border-emerald-700 shadow-sm'; break
      case 'booked': cls += 'cursor-not-allowed opacity-70 pattern-diagonal-lines'; break
      default:
        cls += in_drag
          ? 'cursor-pointer ring-2 border-transparent'
          : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer border-slate-200 dark:border-slate-700'
    }
    if (state === 'selected') cls += ' timeline-cell-hoverable'
    return cls
  }

  const get_cell_style = (state: CellState, in_drag: boolean): React.CSSProperties => {
    const base: React.CSSProperties = { height: ROW_HEIGHT - 8, minWidth: CELL_WIDTH - 16, userSelect: 'none', WebkitUserSelect: 'none' }
    if (state === 'selected') {
      return {
        ...base,
        backgroundColor: 'var(--accent)',
      }
    }
    if (state === 'booked') return { ...base, backgroundColor: booked_bg, borderColor: booked_border }
    if (in_drag) return {
      ...base,
      backgroundColor: 'hsl(var(--accent-hue), var(--accent-saturation), calc(var(--accent-lightness) + 25%))',
      borderColor: 'var(--accent)',
    }
    return base
  }

  if (devices.length === 0) {
    return (
      <div className="flex items-center justify-center h-full bg-white dark:bg-slate-900">
        <div className="text-center">
          <p className="text-slate-500 dark:text-slate-400 mb-2">No devices to display</p>
          <p className="text-sm text-slate-400 dark:text-slate-500">Adjust your filters to see devices</p>
        </div>
      </div>
    )
  }

  return (
    <div ref={container_ref} className="relative h-full flex flex-col bg-white dark:bg-slate-900 overflow-hidden" data-timeline-container>
      {/* Loading bar */}
      <div className={`absolute left-0 right-0 top-0 h-[3px] z-20 overflow-hidden transition-opacity duration-200 ${is_loading ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <div className="timeline-loading-bar" />
      </div>

      {/* Top header with week info + navigation */}
      <div className="flex-shrink-0 px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
        <div className="flex items-center justify-between mb-1.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {week_days.length > 7
              ? `${week_days.length} days (${week_days[0]?.full_label} - ${week_days[week_days.length - 1]?.full_label})`
              : `Week of ${week_days[0]?.full_label} - ${week_days[week_days.length - 1]?.full_label}`}
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => useSchedulerStore.getState().set_week_offset(0)}
              className={`w-[68px] px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-200 ${show_today_button ? 'opacity-100 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-900/30' : 'opacity-0 pointer-events-none'}`}
              title="Go to current week"
            >
              Today
            </button>
            <button onClick={() => navigate_week(-1)} className="w-[76px] px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors border border-slate-200 dark:border-slate-700" aria-label="Previous week">&larr; Prev</button>
            <button onClick={() => navigate_week(1)} className="w-[76px] px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors border border-slate-200 dark:border-slate-700" aria-label="Next week">Next &rarr;</button>
          </div>
        </div>
        <div className="text-xs text-slate-400 dark:text-slate-500">{visible_devices.length} device{visible_devices.length !== 1 ? 's' : ''} &bull; Click or drag to select</div>
        {show_collapsed_notice && (
          <div className="mt-2 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 rounded-md px-3 py-2">
            All device groups are collapsed. Expand a group to see devices.
          </div>
        )}
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Day headers */}
        <div className="flex-shrink-0 flex border-b-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 overflow-x-auto">
          <div className="flex-shrink-0 border-r border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 sticky left-0 z-30" style={{ width: DEVICE_NAME_WIDTH, height: HEADER_HEIGHT }}>
            <div className="h-full flex items-center justify-between px-3">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Devices</span>
              {device_types.length > 0 && (
                <button type="button" onClick={toggle_collapse_all} className="text-[11px] font-medium hover:underline" style={{ color: 'var(--accent)' }}>
                  {all_collapsed ? 'Expand All' : 'Collapse All'}
                </button>
              )}
            </div>
          </div>
          <div className="flex gap-1.5 px-1.5" style={{ minWidth: CELL_WIDTH * Math.max(DAYS_IN_WEEK, week_days.length) }}>
            {week_days.map((day) => (
              <div key={day.date} style={{ minWidth: CELL_WIDTH - 16, height: HEADER_HEIGHT }} className="flex-1 flex flex-col items-center justify-center text-xs font-medium flex-shrink-0">
                <div className={is_past_date(day.date) ? 'text-slate-400 dark:text-slate-600' : 'text-slate-700 dark:text-slate-300'}>{day.full_label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Device groups */}
        <div ref={scroll_ref} className="flex-1 overflow-auto bg-white dark:bg-slate-900" style={{ scrollbarGutter: 'stable' }}>
          {device_types.map((type) => {
            const type_devices = devices_by_type[type]!
            const is_collapsed = !has_active_filters && collapsed_groups.has(type)
            return (
              <div key={type} className="border-b border-slate-200 dark:border-slate-700">
                {/* Group Header */}
                <div
                  className="flex items-center justify-between px-4 py-2 bg-slate-50 dark:bg-slate-800/60 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors relative"
                  onClick={() => toggle_group(type)}
                  style={{ height: GROUP_HEADER_HEIGHT, zIndex: 5 }}
                  role="button"
                  tabIndex={0}
                  aria-expanded={!is_collapsed}
                  aria-label={`${is_collapsed ? 'Expand' : 'Collapse'} ${type} device group`}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle_group(type) } }}
                >
                  <div className="flex items-center gap-2">
                    <svg className={`w-3.5 h-3.5 text-slate-400 dark:text-slate-500 transition-transform ${is_collapsed ? '' : 'rotate-90'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">{type}</span>
                    <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">({type_devices.length})</span>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      type_devices.forEach((d) => {
                        const dates = week_days.filter((day) => !is_past_date(day.date) && !booked_days.has(get_day_key(d.id, day.date))).map((day) => day.date)
                        if (dates.length > 0) add_device_dates(d.id, dates)
                        else if (!selected_devices.includes(d.id)) toggle_device(d.id)
                      })
                    }}
                    className="text-[11px] font-medium hover:underline"
                    style={{ color: 'var(--accent)' }}
                    title="Select all days for all devices in this group"
                  >
                    Select All
                  </button>
                </div>

                {/* Devices list */}
                <div className={`overflow-hidden transition-all duration-300 ease-in-out ${is_collapsed ? 'max-h-0 opacity-0' : 'max-h-[5000px] opacity-100'}`}>
                  {!is_collapsed && type_devices.map((device) => (
                    <div key={device.id} style={{ height: ROW_HEIGHT }} className="flex border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 transition-colors duration-100">
                      {/* Device name */}
                      <div className="flex-shrink-0 flex items-center gap-2.5 px-4 border-r border-slate-200 dark:border-slate-700 sticky left-0 z-10 bg-white dark:bg-slate-900" style={{ width: DEVICE_NAME_WIDTH, height: ROW_HEIGHT }}>
                        <input
                          type="checkbox"
                          checked={selected_devices.includes(device.id)}
                          onChange={(e) => { e.stopPropagation(); toggle_device(device.id) }}
                          className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 cursor-pointer"
                          style={{ accentColor: 'var(--accent)' }}
                          onClick={(e) => e.stopPropagation()}
                        />
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{device.name || 'Unnamed Device'}</span>
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate">{device.device_type_name || 'N/A'}</span>
                        </div>
                      </div>

                      {/* Day cells */}
                      <div className="flex gap-1.5 px-1.5" style={{ width: CELL_WIDTH * Math.max(DAYS_IN_WEEK, week_days.length) }}>
                        {week_days.map((day) => {
                          const cell_state = get_cell_state(device.id, day.date)
                          const in_drag = is_in_drag_range(device.id, day.date)
                          const info = booked_days.get(get_day_key(device.id, day.date))
                          let title: string
                          if (cell_state === 'past') title = `${device.name} - ${day.full_label} (Past)`
                          else if (cell_state === 'ownedPending') title = `${device.name} - ${day.full_label} (Awaiting approval)`
                          else if (cell_state === 'ownedConfirmed') title = `${device.name} - ${day.full_label} (Your booking confirmed)`
                          else if (cell_state === 'booked') {
                            const owner = info?.owner_username || 'Another user'
                            const collabs = info?.collaborators || []
                            title = collabs.length > 0
                              ? `${device.name} - ${day.full_label} (Shared by ${owner} with ${collabs.join(', ')})`
                              : `${device.name} - ${day.full_label} (Booked by ${owner})`
                          } else if (cell_state === 'conflicting') title = `${device.name} - ${day.full_label} (Conflict)`
                          else title = `${device.name} - ${day.full_label} (${cell_state})`

                          const non_interactive = ['past', 'booked', 'newlyConfirmed', 'ownedPending', 'ownedConfirmed'].includes(cell_state)

                          return (
                            <div
                              key={day.date}
                              style={get_cell_style(cell_state, in_drag)}
                              className={get_cell_classes(cell_state, in_drag)}
                              onMouseDown={() => handle_drag_start(device.id, day.date)}
                              onMouseEnter={() => { if (is_dragging) handle_drag_over(device.id, day.date) }}
                              onMouseUp={() => handle_drag_end()}
                              title={title}
                              role="button"
                              tabIndex={non_interactive ? -1 : 0}
                              aria-label={title}
                              aria-disabled={non_interactive}
                              onKeyDown={(e) => {
                                if ((e.key === 'Enter' || e.key === ' ') && !non_interactive) {
                                  e.preventDefault()
                                  if (!is_past_date(day.date) && !booked_days.has(get_day_key(device.id, day.date))) {
                                    toggle_day(device.id, day.date)
                                  }
                                }
                              }}
                            />
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="flex-shrink-0 px-4 py-2.5 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 sticky bottom-0 z-20">
        <div className="flex items-center gap-4 text-[11px] flex-wrap">
          <div className="flex items-center gap-1.5"><div className="w-3.5 h-3.5 bg-slate-100 dark:bg-slate-800 rounded-sm border border-slate-200 dark:border-slate-700" /><span className="text-slate-500 dark:text-slate-400">Available</span></div>
          <div className="flex items-center gap-1.5"><div className="w-3.5 h-3.5 rounded-sm" style={{ backgroundColor: 'var(--accent)' }} /><span className="text-slate-500 dark:text-slate-400">Selected</span></div>
          <div className="flex items-center gap-1.5"><div className="w-3.5 h-3.5 bg-red-500 rounded-sm" /><span className="text-slate-500 dark:text-slate-400">Conflict</span></div>
          <div className="flex items-center gap-1.5"><div className="w-3.5 h-3.5 bg-amber-300 dark:bg-amber-500 rounded-sm border border-amber-400 dark:border-amber-600" /><span className="text-slate-500 dark:text-slate-400">Pending</span></div>
          <div className="flex items-center gap-1.5"><div className="w-3.5 h-3.5 bg-emerald-500 dark:bg-emerald-600 rounded-sm" /><span className="text-slate-500 dark:text-slate-400">Confirmed</span></div>
          <div className="flex items-center gap-1.5"><div className="w-3.5 h-3.5 rounded-sm" style={{ backgroundColor: booked_bg, borderColor: booked_border, borderWidth: 1 }} /><span className="text-slate-500 dark:text-slate-400">Booked</span></div>
          <div className="flex items-center gap-1.5"><div className="w-3.5 h-3.5 bg-slate-100 dark:bg-slate-800 rounded-sm opacity-40 border border-slate-200 dark:border-slate-700" /><span className="text-slate-500 dark:text-slate-400">Past</span></div>
        </div>
      </div>
    </div>
  )
}
