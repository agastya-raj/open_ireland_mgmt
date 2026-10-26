import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getDashboardStats,
  listPendingBookings,
  approveBooking,
  rejectBooking,
  approveGroup,
  rejectGroup,
  listUsers,
  toggleAdmin,
} from '../../../api/endpoints/admin'

export function useDashboardStats() {
  return useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: getDashboardStats,
    refetchInterval: 30_000,
  })
}

export function usePendingBookings(limit = 50, offset = 0) {
  return useQuery({
    queryKey: ['admin', 'pendingBookings', limit, offset],
    queryFn: () => listPendingBookings(limit, offset),
  })
}

export function useApproveBooking() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (bookingId: number) => approveBooking(bookingId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] })
    },
  })
}

export function useRejectBooking() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (bookingId: number) => rejectBooking(bookingId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] })
    },
  })
}

export function useApproveGroup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (groupedBookingId: string) => approveGroup(groupedBookingId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] })
    },
  })
}

export function useRejectGroup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (groupedBookingId: string) => rejectGroup(groupedBookingId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] })
    },
  })
}

export function useAdminUsers(search?: string, limit = 50, offset = 0) {
  return useQuery({
    queryKey: ['admin', 'users', search, limit, offset],
    queryFn: () => listUsers(search, limit, offset),
  })
}

export function useToggleAdmin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, isAdmin }: { userId: number; isAdmin: boolean }) =>
      toggleAdmin(userId, isAdmin),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] })
    },
  })
}
