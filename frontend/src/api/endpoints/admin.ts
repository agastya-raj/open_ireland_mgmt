import { apiClient } from '../client'
import type { User } from '../../types/auth'
import type { DashboardStats, PaginatedBookings } from '../../types/booking'

export interface PaginatedUsers {
  items: User[]
  total: number
  limit: number
  offset: number
}

export function getDashboardStats() {
  return apiClient.get<DashboardStats>('/admin/dashboard')
}

export function listPendingBookings(limit = 50, offset = 0) {
  return apiClient.get<PaginatedBookings>(
    `/admin/bookings/pending?limit=${limit}&offset=${offset}`,
  )
}

export function approveBooking(bookingId: number) {
  return apiClient.put<{ message: string; booking_id: number; status: string }>(
    `/admin/bookings/${bookingId}/approve`,
  )
}

export function rejectBooking(bookingId: number) {
  return apiClient.put<{ message: string; booking_id: number; status: string }>(
    `/admin/bookings/${bookingId}/reject`,
  )
}

export function approveGroup(groupedBookingId: string) {
  return apiClient.put<{ message: string; count: number }>(
    `/admin/bookings/group/${groupedBookingId}/approve`,
  )
}

export function rejectGroup(groupedBookingId: string) {
  return apiClient.put<{ message: string; count: number }>(
    `/admin/bookings/group/${groupedBookingId}/reject`,
  )
}

export function listUsers(search?: string, limit = 50, offset = 0) {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) })
  if (search) params.set('search', search)
  return apiClient.get<PaginatedUsers>(`/admin/users?${params}`)
}

export function toggleAdmin(userId: number, isAdmin: boolean) {
  return apiClient.put<{ message: string; user_id: number; username: string; is_admin: boolean }>(
    `/admin/users/${userId}/admin`,
    { is_admin: isAdmin },
  )
}
