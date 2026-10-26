import { useState, useMemo, useCallback, useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useBookingSelectionStore } from '../../../stores/booking_selection_store'
import { useSchedulerStore } from '../../../stores/scheduler_store'
import { find_conflicts } from '../utils/conflict_detection'
import { createBooking } from '../../../api/endpoints/bookings'
import { useToast } from '../../../components/toast/toast_context'
import CollaboratorInput from './collaborator_input'
import type { SchedulerDevice } from '../../../types/device'
import type { Booking, BookingCreateRequest } from '../../../types/booking'

interface Props {
  user_id: number | null
  username: string | null
  devices: SchedulerDevice[]
  bookings: Booking[]
  on_hide_cart?: () => void
}

export default function BookingCartPanel({ user_id, username, devices, bookings, on_hide_cart }: Props) {
  const selected_slots = useBookingSelectionStore((s) => s.selected_slots)
  const selected_devices = useBookingSelectionStore((s) => s.selected_devices)
  const selected_range = useBookingSelectionStore((s) => s.selected_range)
  const set_selected_range = useBookingSelectionStore((s) => s.set_selected_range)
  const get_grouped = useBookingSelectionStore((s) => s.get_grouped_selections)
  const get_selections = useBookingSelectionStore((s) => s.get_selections)
  const remove_device_dates = useBookingSelectionStore((s) => s.remove_device_dates)
  const clear_all = useBookingSelectionStore((s) => s.clear_all_selections)
  const get_day_key = useBookingSelectionStore((s) => s.get_day_key)
  const collaborators = useBookingSelectionStore((s) => s.collaborators)
  const set_collaborators = useBookingSelectionStore((s) => s.set_collaborators)
  const clear_collaborators = useBookingSelectionStore((s) => s.clear_collaborators)
  const set_newly_confirmed = useSchedulerStore((s) => s.set_newly_confirmed_days)
  const clear_newly_confirmed = useSchedulerStore((s) => s.clear_newly_confirmed_days)
  const clear_active_favorite = useSchedulerStore((s) => s.clear_active_favorite)
  const query_client = useQueryClient()
  const { addToast } = useToast()

  const [message, set_message] = useState('')
  const [is_validating_collabs, set_is_validating_collabs] = useState(false)
  const [is_submitting, set_is_submitting] = useState(false)
  const [allow_conflict, set_allow_conflict] = useState(false)
  const submit_ref = useRef<HTMLButtonElement>(null)

  const selections = useMemo(() => get_selections(), [selected_slots, get_selections])
  const grouped = useMemo(() => get_grouped(), [selected_slots, get_grouped])

  const selection_dates = useMemo(() => {
    const unique = new Set(selections.map((s) => s.date))
    return Array.from(unique).sort()
  }, [selections])

  const eff_start = selected_range.start || selection_dates[0] || null
  const eff_end = selected_range.end || selection_dates[selection_dates.length - 1] || null

  useEffect(() => { if (!username) clear_collaborators() }, [username, clear_collaborators])

  useEffect(() => {
    if (!selected_range.start && !selected_range.end && selection_dates.length > 0) {
      set_selected_range({ start: selection_dates[0]!, end: selection_dates[selection_dates.length - 1]! })
    }
  }, [selected_range, selection_dates, set_selected_range])

  // Conflicts
  const conflicts = useMemo(() => {
    if (selections.length === 0 || bookings.length === 0) return new Set<string>()
    return new Set(find_conflicts(selections, bookings, { current_username: username }))
  }, [selections, bookings, username])

  // Device map
  const device_map = useMemo(() => {
    const m = new Map<number, SchedulerDevice>()
    devices.forEach((d) => m.set(d.id, d))
    return m
  }, [devices])

  // Summary by type
  const summary_by_type = useMemo(() => {
    const summary: Record<string, { type: string; devices: { device: SchedulerDevice; dates: string[] }[] }> = {}
    grouped.forEach((g) => {
      const device = device_map.get(g.device_id)
      if (!device) return
      const type = device.device_type_name || 'Other'
      if (!summary[type]) summary[type] = { type, devices: [] }
      summary[type]!.devices.push({ device, dates: g.dates })
    })
    return summary
  }, [grouped, device_map])

  const device_count = useMemo(() => Object.values(summary_by_type).reduce((s, t) => s + t.devices.length, 0), [summary_by_type])
  const has_valid_range = Boolean(eff_start && eff_end)
  const has_conflicts = conflicts.size > 0
  const can_submit = selected_devices.length > 0 && has_valid_range && selections.length > 0 && (!has_conflicts || allow_conflict) && !is_submitting && !is_validating_collabs

  useEffect(() => { if (!has_conflicts && allow_conflict) set_allow_conflict(false) }, [has_conflicts, allow_conflict])

  const range_label = has_valid_range
    ? `${new Date(eff_start!).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} \u2013 ${new Date(eff_end!).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
    : 'No date range selected'

  const format_dates = (dates: string[]): string => {
    if (dates.length === 0) return ''
    if (dates.length === 1) return new Date(dates[0]!).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    const sorted = [...dates].sort()
    const ranges: { start: string; end: string }[] = []
    let start = sorted[0]!, end = sorted[0]!
    for (let i = 1; i < sorted.length; i++) {
      const diff = (new Date(sorted[i]!).getTime() - new Date(sorted[i - 1]!).getTime()) / (1000 * 60 * 60 * 24)
      if (diff === 1) { end = sorted[i]! } else { ranges.push({ start, end }); start = sorted[i]!; end = sorted[i]! }
    }
    ranges.push({ start, end })
    return ranges.map((r) => {
      if (r.start === r.end) return new Date(r.start).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      return `${new Date(r.start).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${new Date(r.end).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
    }).join(', ')
  }

  const has_conflict = (device_id: number, date: string) => conflicts.has(get_day_key(device_id, date))

  const handle_clear = useCallback(() => {
    if (grouped.length === 0) return
    clear_all()
    set_message('')
    clear_collaborators()
    set_selected_range({ start: null, end: null })
    set_allow_conflict(false)
    clear_active_favorite()
  }, [grouped.length, clear_all, clear_collaborators, set_selected_range, clear_active_favorite])

  const handle_submit = useCallback(async () => {
    if (!user_id || !can_submit) return
    set_is_submitting(true)
    try {
      const payload: BookingCreateRequest = {
        bookings: grouped.map((g) => ({
          device_id: g.device_id,
          dates: g.dates,
          collaborators: collaborators,
        })),
        comment: message || undefined,
      }
      await createBooking(payload)

      const day_keys = selections.map((s) => `${s.device_id}-${s.date}`)
      set_newly_confirmed(day_keys)
      setTimeout(() => clear_newly_confirmed(), 3000)

      clear_all()
      set_message('')
      clear_collaborators()
      set_selected_range({ start: null, end: null })
      set_allow_conflict(false)
      clear_active_favorite()
      await query_client.invalidateQueries({ queryKey: ['bookings'] })
      await query_client.invalidateQueries({ queryKey: ['my-bookings'] })
      addToast('success', `Booking submitted — ${grouped.length} device(s), ${selections.length} day(s)`)
    } catch (err) {
      console.error('Booking failed:', err)
      addToast('error', err instanceof Error ? err.message : 'Booking failed. Please try again.')
    } finally {
      set_is_submitting(false)
    }
  }, [user_id, can_submit, grouped, collaborators, message, selections, clear_all, clear_collaborators, set_selected_range, set_newly_confirmed, clear_newly_confirmed, query_client])

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'Enter' && !is_submitting && can_submit) submit_ref.current?.click()
      if (e.key === 'Escape' && selections.length > 0) clear_all()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [is_submitting, can_submit, selections.length, clear_all])

  if (!username) {
    return (
      <div className="h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-700 p-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">Booking Cart</h2>
        <div className="text-sm text-slate-400 dark:text-slate-500">Please sign in to make bookings</div>
      </div>
    )
  }

  return (
    <div className="h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-700 flex flex-col">
      <div className="flex-shrink-0 p-4 border-b border-slate-200 dark:border-slate-700">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Booking Cart</h2>
          <div className="flex items-center gap-2">
            {grouped.length > 0 && (
              <button onClick={handle_clear} className="text-xs font-medium hover:underline" style={{ color: 'var(--accent)' }}>Clear All</button>
            )}
            {on_hide_cart && (
              <button
                type="button"
                onClick={on_hide_cart}
                className="inline-flex items-center justify-center w-7 h-7 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                title="Hide Cart"
                aria-label="Hide cart"
              >
                <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 6L14 12L8 18" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 6L18 12L12 18" />
                </svg>
              </button>
            )}
          </div>
        </div>
        <div className="space-y-0.5 text-xs text-slate-500 dark:text-slate-400">
          <div><span className="font-medium text-slate-700 dark:text-slate-300">Date range:</span> {range_label}</div>
          <div><span className="font-medium text-slate-700 dark:text-slate-300">Devices:</span> {device_count}</div>
          <div><span className="font-medium text-slate-700 dark:text-slate-300">Total days:</span> {selections.length}</div>
        </div>
        {has_conflicts && <div className="mt-2 text-xs text-red-600 dark:text-red-400">Resolve conflicts highlighted below before submitting.</div>}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {grouped.length === 0 ? (
          <div className="text-center py-12 px-4 animate-slide-in">
            <svg className="w-14 h-14 mx-auto mb-3 text-slate-200 dark:text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
            <h3 className="text-base font-medium text-slate-700 dark:text-slate-300 mb-1">Your cart is empty</h3>
            <p className="text-sm text-slate-400 dark:text-slate-500">Select days in the timeline to start booking.</p>
          </div>
        ) : (
          Object.entries(summary_by_type).sort(([a], [b]) => a.localeCompare(b)).map(([type, ts]) => {
            const type_conflicts = ts.devices.some((di) => di.dates.some((d) => has_conflict(di.device.id, d)))
            return (
              <div key={type} className={`p-3 rounded-lg border ${type_conflicts ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900' : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'}`}>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{type}</h3>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">{ts.devices.length} device{ts.devices.length !== 1 ? 's' : ''}</span>
                </div>
                {type_conflicts && <div className="mb-2 p-2 bg-red-100 dark:bg-red-900/40 rounded text-xs text-red-700 dark:text-red-300">Some days have conflicts</div>}
                <div className="space-y-1.5">
                  {ts.devices.map((di) => {
                    const dev_conflict = di.dates.some((d) => has_conflict(di.device.id, d))
                    return (
                      <div key={di.device.id} className={`p-2 rounded-md border ${dev_conflict ? 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'}`}>
                        <div className="flex items-start justify-between">
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">{di.device.name}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{format_dates(di.dates)}</p>
                            <p className="text-[11px] text-slate-400 dark:text-slate-500">{di.dates.length} day{di.dates.length !== 1 ? 's' : ''}</p>
                          </div>
                          <button
                            onClick={() => remove_device_dates(di.device.id, di.dates)}
                            className="ml-2 p-1 text-slate-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-colors"
                            title="Remove all days for this device"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })
        )}
      </div>

      {grouped.length > 0 && (
        <div className="flex-shrink-0 p-4 border-t border-slate-200 dark:border-slate-700 space-y-3">
          <div>
            <label htmlFor="booking-message" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Notes</label>
            <textarea
              id="booking-message"
              value={message}
              onChange={(e) => set_message(e.target.value)}
              placeholder="Add context or requirements..."
              rows={2}
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:border-sky-500 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20 dark:focus:ring-sky-400/20 outline-none resize-none transition-all"
            />
          </div>
          <div className="space-y-1">
            <CollaboratorInput value={collaborators} onChange={set_collaborators} current_user={username ?? undefined} disabled={!username} on_validating_change={set_is_validating_collabs} />
            <p className="text-[11px] text-slate-400 dark:text-slate-500">Collaborators share access for the same dates.</p>
          </div>
          <button
            ref={submit_ref}
            onClick={handle_submit}
            disabled={!can_submit}
            className={`w-full px-4 py-2.5 rounded-lg text-sm font-semibold transition-all duration-150 flex items-center justify-center gap-2 ${
              !can_submit
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed border border-slate-200 dark:border-slate-700'
                : 'text-white shadow-sm hover:shadow-md active:scale-[0.98]'
            }`}
            style={can_submit ? { backgroundColor: 'var(--accent)' } : undefined}
            aria-label={is_submitting ? 'Submitting booking' : 'Submit booking (Press Enter)'}
          >
            {is_submitting ? (
              <>
                <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" /></svg>
                Submitting...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                Submit Booking
              </>
            )}
          </button>

          {conflicts.size > 0 && (
            <div className="space-y-2 text-xs text-red-600 dark:text-red-400" role="alert">
              <p className="text-center">These selections overlap with an existing booking.</p>
              <label className="flex items-center justify-center gap-2 text-red-600 dark:text-red-300">
                <input type="checkbox" checked={allow_conflict} onChange={(e) => set_allow_conflict(e.target.checked)} className="h-3.5 w-3.5 rounded border-red-300 text-red-600 focus:ring-red-500" />
                Submit anyway (admin will resolve)
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
