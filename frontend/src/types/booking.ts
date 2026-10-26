export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'EXPIRED' | 'CANCELLED'

export interface BookingUserInfo {
  id: number
  username: string
}

export interface BookingDeviceInfo {
  id: number
  name: string
  device_type: string
}

export interface Booking {
  id: number
  device: BookingDeviceInfo
  user: BookingUserInfo
  start_date: string
  status: BookingStatus
  grouped_booking_id: string
  is_collaborator: boolean
  collaborators: string[] | null
  comment: string | null
  has_conflict: boolean
  created_at: string
}

export interface BookingCreateRequest {
  bookings: { device_id: number; dates: string[]; collaborators: string[] }[]
  comment?: string
}

export interface BookingCreateResult {
  message: string
  count: number
  grouped_booking_id: string
  conflicts: Array<{ device_id: number; date: string; booked_by: string[] }>
}

export interface BookingWeekDevice {
  device_id: number
  device_name: string
  device_type: string
  is_schedulable: boolean
}

export interface BookingWeekSlot {
  date: string
  bookings: Booking[]
}

export interface BookingWeekResponse {
  devices: BookingWeekDevice[]
  week_start: string
  week_end: string
  slots: Record<string, Booking[]>
}

export interface DashboardStats {
  total_devices: number
  pending_bookings: number
  active_bookings: number
  total_users: number
}

export interface PaginatedBookings {
  items: Booking[]
  total: number
  limit: number
  offset: number
}

export interface FavoriteDeviceInfo {
  id: number
  name: string
  device_type: string
}

export interface BookingFavorite {
  id: number
  name: string
  device_ids: number[]
  devices: FavoriteDeviceInfo[]
  created_at: string
}
