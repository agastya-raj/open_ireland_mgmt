import type { Booking } from '../../../types/booking'

const INACTIVE_STATUSES = new Set(['CANCELLED', 'EXPIRED', 'REJECTED'])

interface Selection {
  device_id: number
  date: string
}

interface ConflictOptions {
  current_user_id?: number | null
  current_username?: string | null
}

export function find_conflicts(
  selections: Selection[],
  bookings: Booking[],
  options: ConflictOptions = {}
): string[] {
  const { current_username } = options

  const booked_keys = new Map<string, Booking>()
  for (const booking of bookings) {
    if (INACTIVE_STATUSES.has(booking.status)) continue
    const key = `${booking.device.id}-${booking.start_date}`
    const existing = booked_keys.get(key)
    if (!existing || (existing.is_collaborator && !booking.is_collaborator)) {
      booked_keys.set(key, booking)
    }
  }

  const conflict_keys: string[] = []
  for (const sel of selections) {
    const key = `${sel.device_id}-${sel.date}`
    const booking = booked_keys.get(key)
    if (!booking) continue

    const owner = booking.user.username.toLowerCase()
    const current = current_username?.toLowerCase() ?? ''

    if (owner === current) continue

    const collaborators = booking.collaborators ?? []
    if (collaborators.some((c) => c.toLowerCase() === current)) continue

    conflict_keys.push(key)
  }

  return conflict_keys
}
