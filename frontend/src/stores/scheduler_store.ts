import { create } from 'zustand'

const FILTERS_STORAGE_KEY = 'scheduler_filters'

interface Filters {
  search_query: string
  device_types: string[]
  device_ids: number[]
}

interface DateRange {
  start: string | null
  end: string | null
}

interface ActiveFavorite {
  device_ids: number[]
  name: string
}

interface SchedulerState {
  filters: Filters
  timeline: {
    week_start: string | null
    current_week_offset: number
  }
  ui: {
    newly_confirmed_days: Set<string>
    date_range: DateRange
    active_favorite: ActiveFavorite | null
  }

  set_filters: (filters: Partial<Filters>) => void
  set_search_query: (query: string) => void
  set_device_types: (types: string[]) => void
  toggle_device_type: (type: string) => void
  set_device_ids: (ids: number[]) => void
  set_week_start: (start: string) => void
  set_week_offset: (offset: number) => void
  navigate_week: (direction: number) => void
  set_date_range: (range: Partial<DateRange>) => void
  set_newly_confirmed_days: (days: Iterable<string>) => void
  clear_newly_confirmed_days: () => void
  set_active_favorite: (fav: ActiveFavorite) => void
  clear_active_favorite: () => void
}

function load_persisted_filters(): Filters {
  const defaults: Filters = { search_query: '', device_types: [], device_ids: [] }
  try {
    const saved = localStorage.getItem(FILTERS_STORAGE_KEY)
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<Filters>
      // Never persist device_ids — they're transient (set via "Book Again" favorites)
      return { ...defaults, ...parsed, device_ids: [] }
    }
  } catch { /* ignore */ }
  return defaults
}

function persist_filters(filters: Filters) {
  try {
    // Exclude device_ids from persistence — they're transient
    const { device_ids: _, ...persistable } = filters
    localStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify(persistable))
  } catch { /* ignore */ }
}

export const useSchedulerStore = create<SchedulerState>((set, get) => ({
  filters: load_persisted_filters(),

  timeline: {
    week_start: null,
    current_week_offset: 0,
  },

  ui: {
    newly_confirmed_days: new Set<string>(),
    date_range: { start: null, end: null },
    active_favorite: null,
  },

  set_filters: (partial) => {
    const updated = { ...get().filters, ...partial }
    persist_filters(updated)
    set({ filters: updated })
  },

  set_search_query: (search_query) => {
    const updated = { ...get().filters, search_query }
    persist_filters(updated)
    set({ filters: updated })
  },

  set_device_types: (device_types) => {
    const updated = { ...get().filters, device_types }
    persist_filters(updated)
    set({ filters: updated })
  },

  toggle_device_type: (type) => {
    const current = get().filters.device_types
    const device_types = current.includes(type)
      ? current.filter((t) => t !== type)
      : [...current, type]
    const updated = { ...get().filters, device_types }
    persist_filters(updated)
    set({ filters: updated })
  },

  set_device_ids: (device_ids) => {
    const updated = { ...get().filters, device_ids }
    persist_filters(updated)
    set({ filters: updated })
  },

  set_week_start: (week_start) =>
    set((state) => ({ timeline: { ...state.timeline, week_start } })),

  set_week_offset: (current_week_offset) =>
    set((state) => ({ timeline: { ...state.timeline, current_week_offset } })),

  navigate_week: (direction) =>
    set((state) => {
      const next_offset = state.timeline.current_week_offset + direction
      const { start, end } = state.ui.date_range
      const shift_date = (date_str: string | null, weeks: number): string | null => {
        if (!date_str) return date_str
        const d = new Date(date_str)
        if (Number.isNaN(d.getTime())) return date_str
        d.setDate(d.getDate() + weeks * 7)
        return d.toISOString().split('T')[0]!
      }
      const next_range = start && end
        ? { start: shift_date(start, direction), end: shift_date(end, direction) }
        : state.ui.date_range

      return {
        timeline: { ...state.timeline, current_week_offset: next_offset },
        ui: { ...state.ui, date_range: next_range },
      }
    }),

  set_date_range: (range) =>
    set((state) => ({
      ui: { ...state.ui, date_range: { ...state.ui.date_range, ...range } },
    })),

  set_newly_confirmed_days: (days) =>
    set((state) => ({
      ui: { ...state.ui, newly_confirmed_days: new Set(days) },
    })),

  clear_newly_confirmed_days: () =>
    set((state) => ({
      ui: { ...state.ui, newly_confirmed_days: new Set<string>() },
    })),

  set_active_favorite: (fav) =>
    set((state) => ({
      ui: { ...state.ui, active_favorite: fav },
    })),

  clear_active_favorite: () =>
    set((state) => ({
      ui: { ...state.ui, active_favorite: null },
    })),
}))
