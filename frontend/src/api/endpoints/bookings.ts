import { apiClient } from '../client'
import type { Booking, BookingCreateRequest, BookingCreateResult, BookingWeekResponse, BookingFavorite } from '../../types/booking'

export function getWeekBookings(week_start?: string) {
  const params = new URLSearchParams()
  if (week_start) params.set('week_start', week_start)
  const query = params.toString()
  return apiClient.get<BookingWeekResponse>(`/bookings/week${query ? `?${query}` : ''}`)
}

export function getRangeBookings(start_date: string, end_date: string) {
  return apiClient.get<BookingWeekResponse>(`/bookings/range?start_date=${start_date}&end_date=${end_date}`)
}

export function createBooking(data: BookingCreateRequest) {
  return apiClient.post<BookingCreateResult>('/bookings', data)
}

export function cancelBooking(id: number) {
  return apiClient.put<{ message: string }>(`/bookings/${id}/cancel`)
}

export function cancelGroup(groupedBookingId: string) {
  return apiClient.put<{ message: string }>(`/bookings/group/${groupedBookingId}/cancel`)
}

export function getMyBookings() {
  return apiClient.get<Booking[]>('/bookings/my')
}

export function getFavorites() {
  return apiClient.get<BookingFavorite[]>('/bookings/favorites')
}

export function createFavorite(name: string, device_ids: number[]) {
  return apiClient.post<BookingFavorite>('/bookings/favorites', { name, device_ids })
}

export function deleteFavorite(id: number) {
  return apiClient.delete<{ message: string }>(`/bookings/favorites/${id}`)
}
