import { create } from 'zustand'
import { dedupe_and_sort_dates } from '../utils/date'

const STORAGE_KEY = 'scheduler_device_selection'

interface SelectionRange {
  start: string | null
  end: string | null
}

interface Selection {
  device_id: number
  date: string
}

interface GroupedSelection {
  device_id: number
  dates: string[]
}

interface BookingSelectionState {
  selected_range: SelectionRange
  selected_devices: number[]
  selected_slots: Record<string, string[]>
  collaborators: string[]

  set_selected_range: (range: SelectionRange) => void
  clear_all_selections: () => void
  set_collaborators: (names: string[]) => void
  clear_collaborators: () => void
  add_device_dates: (device_id: number, dates: string[]) => void
  set_device_dates: (device_id: number, dates: string[]) => void
  remove_device_dates: (device_id: number, dates: string[]) => void
  toggle_day: (device_id: number, date: string) => void
  remove_day: (device_id: number, date: string) => void
  toggle_device: (device_id: number) => void
  import_device_selections: (device_ids: number[], dates: string[]) => void
  is_device_selected: (device_id: number) => boolean
  is_day_selected: (device_id: number, date: string) => boolean
  get_day_key: (device_id: number, date: string) => string
  get_selections: () => Selection[]
  get_grouped_selections: () => GroupedSelection[]
}

const DEFAULTS = {
  selected_range: { start: null, end: null } as SelectionRange,
  selected_devices: [] as number[],
  selected_slots: {} as Record<string, string[]>,
  collaborators: [] as string[],
}

function load_persisted(): typeof DEFAULTS {
  if (typeof window === 'undefined') return { ...DEFAULTS }
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (!stored) return { ...DEFAULTS }
    const parsed = JSON.parse(stored)
    if (typeof parsed !== 'object' || parsed === null) return { ...DEFAULTS }

    const range_raw = parsed.selected_range || parsed.selectedRange || {}
    const selected_range: SelectionRange = {
      start: typeof range_raw.start === 'string' ? range_raw.start : null,
      end: typeof range_raw.end === 'string' ? range_raw.end : null,
    }

    const selected_devices = Array.isArray(parsed.selected_devices || parsed.selectedDevices)
      ? (parsed.selected_devices || parsed.selectedDevices).map(Number).filter(Number.isFinite)
      : []

    const today_str = new Date().toISOString().split('T')[0]!

    const slots_raw = parsed.selected_slots || parsed.selectedSlots || {}
    const selected_slots: Record<string, string[]> = {}
    for (const [key, val] of Object.entries(slots_raw)) {
      if (Array.isArray(val)) {
        const future_dates = (val as string[]).filter((d) => typeof d === 'string' && d.length > 0 && d >= today_str).sort()
        if (future_dates.length > 0) {
          selected_slots[key] = future_dates
        }
      }
    }

    // Remove devices that no longer have any selected slots
    const valid_device_ids = new Set(Object.keys(selected_slots).map(Number))
    const cleaned_devices = selected_devices.filter((id) => valid_device_ids.has(id))

    // Clamp selected_range to today
    const clamped_range: SelectionRange = { ...selected_range }
    if (clamped_range.start && clamped_range.start < today_str) {
      clamped_range.start = today_str
    }
    if (clamped_range.end && clamped_range.end < today_str) {
      clamped_range.start = null
      clamped_range.end = null
    }

    const collaborators = Array.isArray(parsed.collaborators)
      ? parsed.collaborators.filter((n: unknown) => typeof n === 'string')
      : []

    const result = { selected_range: clamped_range, selected_devices: cleaned_devices, selected_slots, collaborators }
    persist(result)
    return result
  } catch {
    return { ...DEFAULTS }
  }
}

function persist(snapshot: typeof DEFAULTS) {
  if (typeof window === 'undefined') return
  try {
    const is_default =
      !snapshot.selected_range.start && !snapshot.selected_range.end &&
      snapshot.selected_devices.length === 0 &&
      Object.keys(snapshot.selected_slots).length === 0 &&
      snapshot.collaborators.length === 0
    if (is_default) {
      window.localStorage.removeItem(STORAGE_KEY)
      return
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
  } catch { /* ignore */ }
}

function snapshot_and_persist(
  state: typeof DEFAULTS,
  overrides: Partial<typeof DEFAULTS> = {}
) {
  persist({
    selected_range: overrides.selected_range ?? state.selected_range,
    selected_devices: overrides.selected_devices ?? state.selected_devices,
    selected_slots: overrides.selected_slots ?? state.selected_slots,
    collaborators: overrides.collaborators ?? state.collaborators,
  })
}

export const useBookingSelectionStore = create<BookingSelectionState>((set, get) => {
  const persisted = load_persisted()

  return {
    ...persisted,

    set_selected_range: (range) =>
      set((state) => {
        snapshot_and_persist(state, { selected_range: range })
        return { selected_range: range }
      }),

    clear_all_selections: () =>
      set((state) => {
        const cleared = { ...DEFAULTS }
        snapshot_and_persist(state, cleared)
        return cleared
      }),

    set_collaborators: (names) =>
      set((state) => {
        const collaborators = Array.isArray(names) ? [...names] : []
        snapshot_and_persist(state, { collaborators })
        return { collaborators }
      }),

    clear_collaborators: () =>
      set((state) => {
        snapshot_and_persist(state, { collaborators: [] })
        return { collaborators: [] }
      }),

    add_device_dates: (device_id, dates) =>
      set((state) => {
        if (!dates || dates.length === 0) {
          if (state.selected_devices.includes(device_id)) return state
          const selected_devices = [...state.selected_devices, device_id]
          snapshot_and_persist(state, { selected_devices })
          return { selected_devices }
        }
        const existing = state.selected_slots[device_id] || []
        const combined = dedupe_and_sort_dates([...existing, ...dates])
        const selected_slots = { ...state.selected_slots, [device_id]: combined }
        const selected_devices = state.selected_devices.includes(device_id)
          ? state.selected_devices
          : [...state.selected_devices, device_id]
        snapshot_and_persist(state, { selected_devices, selected_slots })
        return { selected_devices, selected_slots }
      }),

    set_device_dates: (device_id, dates) =>
      set((state) => {
        const selected_slots = { ...state.selected_slots }
        if (!dates || dates.length === 0) {
          delete selected_slots[device_id]
        } else {
          selected_slots[device_id] = dedupe_and_sort_dates(dates)
        }
        const has_dates = selected_slots[device_id]?.length ?? 0
        const selected_devices = has_dates
          ? (state.selected_devices.includes(device_id) ? state.selected_devices : [...state.selected_devices, device_id])
          : state.selected_devices.filter((id) => id !== device_id)
        snapshot_and_persist(state, { selected_devices, selected_slots })
        return { selected_devices, selected_slots }
      }),

    remove_device_dates: (device_id, dates) =>
      set((state) => {
        if (!dates || dates.length === 0) return state
        const existing = state.selected_slots[device_id]
        if (!existing) return state
        const remaining = existing.filter((d) => !dates.includes(d))
        const selected_slots = { ...state.selected_slots }
        if (remaining.length === 0) {
          delete selected_slots[device_id]
        } else {
          selected_slots[device_id] = remaining
        }
        const selected_devices = remaining.length === 0
          ? state.selected_devices.filter((id) => id !== device_id)
          : state.selected_devices
        snapshot_and_persist(state, { selected_devices, selected_slots })
        return { selected_devices, selected_slots }
      }),

    toggle_day: (device_id, date) => {
      if (get().is_day_selected(device_id, date)) {
        get().remove_device_dates(device_id, [date])
      } else {
        get().add_device_dates(device_id, [date])
      }
    },

    remove_day: (device_id, date) => get().remove_device_dates(device_id, [date]),

    toggle_device: (device_id) => {
      if (get().is_device_selected(device_id)) {
        set((state) => {
          const selected_devices = state.selected_devices.filter((id) => id !== device_id)
          const selected_slots = { ...state.selected_slots }
          delete selected_slots[device_id]
          snapshot_and_persist(state, { selected_devices, selected_slots })
          return { selected_devices, selected_slots }
        })
      } else {
        get().add_device_dates(device_id, [])
      }
    },

    import_device_selections: (device_ids, dates) => {
      const unique_ids = Array.from(new Set(device_ids || []))
      const unique_dates = dedupe_and_sort_dates(dates || [])
      set((state) => {
        const selected_slots = { ...state.selected_slots }
        const selected_devices = [...state.selected_devices]
        unique_ids.forEach((id) => {
          if (unique_dates.length > 0) {
            const existing = state.selected_slots[id] || []
            selected_slots[id] = dedupe_and_sort_dates([...existing, ...unique_dates])
          }
          if (!selected_devices.includes(id)) selected_devices.push(id)
        })
        snapshot_and_persist(state, { selected_devices, selected_slots })
        return { selected_devices, selected_slots }
      })
    },

    is_device_selected: (device_id) => get().selected_devices.includes(device_id),

    is_day_selected: (device_id, date) => {
      const slots = get().selected_slots[device_id]
      return Array.isArray(slots) ? slots.includes(date) : false
    },

    get_day_key: (device_id, date) => `${device_id}-${date}`,

    get_selections: () => {
      const { selected_slots } = get()
      const selections: Selection[] = []
      for (const [id_str, dates] of Object.entries(selected_slots)) {
        const device_id = Number(id_str)
        for (const date of dates) {
          selections.push({ device_id, date })
        }
      }
      return selections
    },

    get_grouped_selections: () => {
      const { selected_slots } = get()
      return Object.entries(selected_slots).map(([id_str, dates]) => ({
        device_id: Number(id_str),
        dates: dedupe_and_sort_dates(dates),
      }))
    },
  }
})
