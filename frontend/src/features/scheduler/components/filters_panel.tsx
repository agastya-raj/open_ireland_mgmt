import { useMemo, useState, useCallback, useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import Fuse from 'fuse.js'
import { useSchedulerStore } from '../../../stores/scheduler_store'
import { useBookingSelectionStore } from '../../../stores/booking_selection_store'
import { getFavorites } from '../../../api/endpoints/bookings'
import DateRangeSelector from './date_range_selector'
import type { SchedulerDevice } from '../../../types/device'

const DATE_PREF_KEY = 'scheduler_date_preference'

interface Props {
  devices: SchedulerDevice[]
  is_loading: boolean
  error: Error | null
  username: string | null
  on_reset_selection?: () => void
  on_hide_sidebar?: () => void
}

export default function FiltersPanel({ devices, is_loading, error, username, on_reset_selection, on_hide_sidebar }: Props) {
  const { filters, ui, set_search_query, toggle_device_type, set_date_range, set_week_offset, set_device_types, set_device_ids } = useSchedulerStore()
  const active_favorite = useSchedulerStore((s) => s.ui.active_favorite)
  const set_active_favorite = useSchedulerStore((s) => s.set_active_favorite)
  const clear_active_favorite = useSchedulerStore((s) => s.clear_active_favorite)
  const set_selected_range = useBookingSelectionStore((s) => s.set_selected_range)
  const clear_all = useBookingSelectionStore((s) => s.clear_all_selections)
  const search_ref = useRef<HTMLInputElement>(null)

  // Fetch favorites (only when logged in)
  const { data: favorites = [] } = useQuery({
    queryKey: ['favorites'],
    queryFn: getFavorites,
    enabled: !!username,
    staleTime: 30_000,
  })

  // Device types from data
  const device_types = useMemo(() => {
    const types = new Set<string>()
    devices.forEach((d) => { if (d.device_type_name) types.add(d.device_type_name) })
    return Array.from(types).sort()
  }, [devices])

  // Fuzzy search
  const fuse = useMemo(() => {
    if (devices.length === 0) return null
    return new Fuse(devices, {
      includeScore: true,
      threshold: 0.4,
      ignoreLocation: true,
      minMatchCharLength: 2,
      distance: 150,
      keys: [
        { name: 'name', weight: 0.5 },
        { name: 'polatis_name', weight: 0.3 },
        { name: 'device_type_name', weight: 0.2 },
        { name: 'mgmt_ip', weight: 0.2 },
      ],
    })
  }, [devices])

  const trimmed = filters.search_query?.trim() ?? ''

  const suggestion = useMemo(() => {
    if (!trimmed || !fuse) return null
    const results = fuse.search(trimmed, { limit: 5 })
    if (results.length === 0) return null
    const best = results[0]!
    if (best.item.name.toLowerCase() === trimmed.toLowerCase()) return null
    if (typeof best.score === 'number' && best.score > 0.5) return null
    return best.item.name
  }, [trimmed, fuse])

  const handle_reset = useCallback(() => {
    set_search_query('')
    set_device_types([])
    set_device_ids([])
    set_date_range({ start: null, end: null })
    set_selected_range({ start: null, end: null })
    set_week_offset(0)
    clear_all()
    clear_active_favorite()
    try { localStorage.removeItem(DATE_PREF_KEY) } catch { /* */ }
    on_reset_selection?.()
  }, [clear_all, clear_active_favorite, on_reset_selection, set_date_range, set_device_ids, set_device_types, set_search_query, set_selected_range, set_week_offset])

  // Load persisted date preference on mount
  useEffect(() => {
    if (ui.date_range.start || ui.date_range.end) return
    try {
      const stored = localStorage.getItem(DATE_PREF_KEY)
      if (!stored) return
      const { range } = JSON.parse(stored) as { range?: { start?: string; end?: string } }
      if (range?.start && range?.end) {
        set_date_range({ start: range.start, end: range.end })
        set_selected_range({ start: range.start, end: range.end })
      }
    } catch { /* */ }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // `/` keyboard shortcut to focus search
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      e.preventDefault()
      search_ref.current?.focus()
      search_ref.current?.select()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  if (error) {
    return (
      <div className="h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700 p-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">Filters</h2>
        <div className="text-sm text-red-600 dark:text-red-400">Error loading devices: {error.message}</div>
      </div>
    )
  }

  return (
    <div className="h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex-shrink-0 p-4 border-b border-slate-200 dark:border-slate-700">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Quick Book</h2>
          {on_hide_sidebar && (
            <button
              type="button"
              onClick={on_hide_sidebar}
              className="inline-flex items-center justify-center w-8 h-8 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              title="Hide Sidebar"
              aria-label="Hide sidebar"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 6L10 12L16 18" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6L6 12L12 18" />
              </svg>
            </button>
          )}
        </div>

        <div className="mt-4">
          <input
            ref={search_ref}
            type="text"
            value={filters.search_query}
            onChange={(e) => set_search_query(e.target.value)}
            placeholder="Search devices..."
            className="w-full px-3.5 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:border-sky-500 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20 dark:focus:ring-sky-400/20 outline-none transition-all"
            autoFocus
            title="Search (/)"
            aria-label="Search devices"
          />
          {suggestion && (
            <div className="mt-2 text-xs text-slate-400 dark:text-slate-500">
              Did you mean{' '}
              <button type="button" onClick={() => set_search_query(suggestion)} className="hover:underline font-medium" style={{ color: 'var(--accent)' }}>
                {suggestion}
              </button>
              ?
            </div>
          )}
        </div>

        <DateRangeSelector date_range={ui.date_range} set_date_range={set_date_range} set_week_offset={set_week_offset} />
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* Device Type Filters */}
        <div className="mb-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <details className="group" open>
            <summary className="cursor-pointer text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 list-none">
              <div className="flex items-center justify-between">
                <span>Device Types</span>
                <svg className="w-4 h-4 transition-transform group-open:rotate-180 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </summary>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {device_types.map((type) => {
                const selected = filters.device_types.includes(type)
                return (
                  <button
                    key={type}
                    onClick={() => toggle_device_type(type)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors border ${
                      selected
                        ? 'text-white border-transparent'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                    style={selected ? { backgroundColor: 'var(--accent)' } : undefined}
                  >
                    {type}
                  </button>
                )
              })}
            </div>
            {filters.device_types.length > 0 && (
              <button onClick={() => set_device_types([])} className="mt-2 text-xs font-medium hover:underline" style={{ color: 'var(--accent)' }}>
                Clear all
              </button>
            )}
          </details>
        </div>

        {/* Favorites */}
        {favorites.length > 0 && (
          <div className="mb-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <details className="group" open>
              <summary className="cursor-pointer text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 list-none">
                <div className="flex items-center justify-between">
                  <span>Favorites</span>
                  <svg className="w-4 h-4 transition-transform group-open:rotate-180 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </summary>
              <div className="mt-2 space-y-1.5">
                {favorites.map((fav) => {
                  const is_active = active_favorite?.name === fav.name && active_favorite?.device_ids.length === fav.device_ids.length
                  return (
                    <button
                      key={fav.id}
                      type="button"
                      onClick={() => {
                        if (is_active) {
                          set_device_ids([])
                          clear_active_favorite()
                        } else {
                          set_device_ids(fav.device_ids)
                          set_active_favorite({ device_ids: fav.device_ids, name: fav.name })
                        }
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg border transition-colors ${
                        is_active
                          ? 'border-l-2 bg-sky-50 dark:bg-sky-950/30 border-sky-400 dark:border-sky-500'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <svg className={`w-3.5 h-3.5 flex-shrink-0 ${is_active ? 'text-yellow-400' : 'text-slate-400 dark:text-slate-500'}`} fill="currentColor" viewBox="0 0 24 24">
                          <path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                        </svg>
                        <span className={`text-xs font-medium truncate ${is_active ? 'text-sky-700 dark:text-sky-300' : 'text-slate-700 dark:text-slate-300'}`}>{fav.name}</span>
                        <span className={`ml-auto text-[10px] font-medium rounded-full px-1.5 py-0.5 flex-shrink-0 ${
                          is_active ? 'bg-sky-200 dark:bg-sky-800 text-sky-700 dark:text-sky-300' : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                        }`}>{fav.device_ids.length}</span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </details>
          </div>
        )}

        {/* Favorite filter notice */}
        {filters.device_ids.length > 0 && (
          <div className="mb-4 p-2.5 rounded-lg border border-yellow-700/40 bg-yellow-900/20">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <svg className="w-3.5 h-3.5 text-yellow-400 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
                <span className="text-xs text-yellow-300 font-medium">
                  Showing {filters.device_ids.length} favorite device{filters.device_ids.length !== 1 ? 's' : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => set_device_ids([])}
                className="text-[11px] text-yellow-400 hover:text-yellow-300 font-medium hover:underline"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {is_loading && <div className="text-sm text-slate-400 dark:text-slate-500">Loading devices...</div>}
        {!is_loading && devices.length > 0 && (
          <div className="text-xs text-slate-400 dark:text-slate-500 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            {devices.length} device{devices.length !== 1 ? 's' : ''} found
          </div>
        )}
      </div>

      <div className="flex-shrink-0 p-4 border-t border-slate-200 dark:border-slate-700">
        <button type="button" onClick={handle_reset} className="text-xs font-medium hover:underline" style={{ color: 'var(--accent)' }}>
          Reset Selection
        </button>
      </div>
    </div>
  )
}
