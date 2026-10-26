import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as api from '../../../api/endpoints/inventory'
import type { DeviceFilters } from '../../../api/endpoints/inventory'
import type { DeviceCreate, DeviceUpdate } from '../../../types/device'

export function useDevices(filters: DeviceFilters = {}) {
  return useQuery({
    queryKey: ['devices', filters],
    queryFn: () => api.listDevices(filters),
  })
}

export function useDevice(id: number) {
  return useQuery({
    queryKey: ['device', id],
    queryFn: () => api.getDevice(id),
    enabled: id > 0,
  })
}

export function useCreateDevice() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: DeviceCreate) => api.createDevice(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['devices'] })
    },
  })
}

export function useUpdateDevice() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: DeviceUpdate }) =>
      api.updateDevice(id, data),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['devices'] })
      qc.invalidateQueries({ queryKey: ['device', vars.id] })
    },
  })
}

export function useDeleteDevice() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.deleteDevice(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['devices'] })
    },
  })
}

export function useManageTags() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ deviceId, tagIds }: { deviceId: number; tagIds: number[] }) =>
      api.manageTags(deviceId, tagIds),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['devices'] })
      qc.invalidateQueries({ queryKey: ['device', vars.deviceId] })
    },
  })
}

export function useDeviceHistory(deviceId: number) {
  return useQuery({
    queryKey: ['deviceHistory', deviceId],
    queryFn: () => api.getDeviceHistory(deviceId),
    enabled: deviceId > 0,
  })
}
