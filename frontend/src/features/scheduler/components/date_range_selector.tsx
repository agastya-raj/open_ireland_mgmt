import { useMemo } from 'react'
import { useBookingSelectionStore } from '../../../stores/booking_selection_store'
import { useSchedulerStore } from '../../../stores/scheduler_store'
import { format_iso_date, get_monday } from '../../../utils/date'

const DATE_PREF_KEY = 'scheduler_date_preference'

function persist_pref(label: string, start: string, end: string) {
  try { localStorage.setItem(DATE_PREF_KEY, JSON.stringify({ label, range: { start, end } })) } catch { /* */ }
}

function clear_pref() {
  try { localStorage.removeItem(DATE_PREF_KEY) } catch { /* */ }
}

interface Props {
  date_range: { start: string | null; end: string | null }
  set_date_range: (range: { start?: string | null; end?: string | null }) => void
  set_week_offset: (offset: number) => void
}

function get_dates_in_range(start: string, end: string): string[] {
  const dates: string[] = []
  const cursor = new Date(start + 'T00:00:00')
  const end_date = new Date(end + 'T00:00:00')
  while (cursor <= end_date) {
    dates.push(format_iso_date(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }
  return dates
}

export default function DateRangeSelector({ date_range, set_date_range, set_week_offset }: Props) {
  const set_selected_range = useBookingSelectionStore((s) => s.set_selected_range)
  const import_device_selections = useBookingSelectionStore((s) => s.import_device_selections)
  const active_favorite = useSchedulerStore((s) => s.ui.active_favorite)
  const clear_active_favorite = useSchedulerStore((s) => s.clear_active_favorite)

  const presets = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const week_start = get_monday(today)

    const next_week = new Date(week_start)
    next_week.setDate(next_week.getDate() + 7)

    const two_weeks_end = new Date(week_start)
    two_weeks_end.setDate(two_weeks_end.getDate() + 13)

    const month_end = new Date(week_start)
    month_end.setDate(month_end.getDate() + 34)

    const end_of = (d: Date, days: number) => {
      const e = new Date(d)
      e.setDate(e.getDate() + days)
      return format_iso_date(e)
    }

    return [
      { label: 'This Week', start: format_iso_date(week_start), end: end_of(week_start, 6) },
      { label: 'Next Week', start: format_iso_date(next_week), end: end_of(next_week, 6) },
      { label: '2 Weeks', start: format_iso_date(week_start), end: format_iso_date(two_weeks_end) },
      { label: '1 Month', start: format_iso_date(week_start), end: format_iso_date(month_end) },
    ]
  }, [])

  const compute_week_offset = (start_str: string) => {
    const target = get_monday(new Date(start_str))
    const current = get_monday(new Date())
    return Math.round((target.getTime() - current.getTime()) / (7 * 24 * 60 * 60 * 1000))
  }

  const auto_fill_favorite = (start: string, end: string) => {
    if (!active_favorite) return
    const weekdays = get_dates_in_range(start, end)
    if (weekdays.length > 0) {
      import_device_selections(active_favorite.device_ids, weekdays)
    }
    clear_active_favorite()
  }

  const handle_preset = (preset: typeof presets[number]) => {
    set_date_range({ start: preset.start, end: preset.end })
    set_selected_range({ start: preset.start, end: preset.end })
    persist_pref(preset.label, preset.start, preset.end)
    set_week_offset(compute_week_offset(preset.start))
    auto_fill_favorite(preset.start, preset.end)
  }

  const handle_custom = (start: string | null, end: string | null) => {
    set_date_range({ start, end })
    set_selected_range({ start, end })
    if (start && end) {
      persist_pref('Custom Range', start, end)
      auto_fill_favorite(start, end)
    } else if (!start && !end) {
      clear_pref()
    }
    if (start) set_week_offset(compute_week_offset(start))
  }

  const has_range = Boolean(date_range.start && date_range.end)

  return (
    <section className="pt-4 border-t border-gray-200 dark:border-gray-700">
      <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Date Range</h3>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Date range presets">
        {presets.map((p) => {
          const active = date_range.start === p.start && date_range.end === p.end
          return (
            <button
              key={p.label}
              onClick={() => handle_preset(p)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                active
                  ? 'bg-blue-600 dark:bg-blue-500 text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
              aria-pressed={active}
            >
              {p.label}
            </button>
          )
        })}
      </div>

      <div className="mt-4 grid gap-3 text-xs text-gray-700 dark:text-gray-300">
        <label className="flex items-center gap-2">
          <span className="min-w-[48px] text-xs font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wide">Start</span>
          <input
            type="date"
            value={date_range.start ?? ''}
            onChange={(e) => handle_custom(e.target.value || null, date_range.end)}
            className="flex-1 px-2 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400"
            aria-label="Start date"
          />
        </label>
        <label className="flex items-center gap-2">
          <span className="min-w-[48px] text-xs font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wide">End</span>
          <input
            type="date"
            value={date_range.end ?? ''}
            onChange={(e) => handle_custom(date_range.start, e.target.value || null)}
            className="flex-1 px-2 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400"
            aria-label="End date"
          />
        </label>
      </div>

      <div className="mt-3 flex items-center justify-between">
        {has_range ? (
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Selected: {new Date(date_range.start!).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            {' \u2013 '}
            {new Date(date_range.end!).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </p>
        ) : (
          <p className="text-xs text-gray-400 dark:text-gray-500">Choose preset or custom range</p>
        )}
        {has_range && (
          <button
            onClick={() => {
              set_date_range({ start: null, end: null })
              set_selected_range({ start: null, end: null })
              clear_pref()
            }}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
          >
            Clear
          </button>
        )}
      </div>
    </section>
  )
}
