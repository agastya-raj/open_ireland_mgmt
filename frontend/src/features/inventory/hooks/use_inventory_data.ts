import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as api from '../../../api/endpoints/inventory'
import type { DeviceTypeCreate, ManufacturerCreate, SiteCreate, TagCreate } from '../../../types/device'

const LOOKUP_STALE = 10 * 60 * 1000

// --- Device Types ---

export function useDeviceTypes() {
  return useQuery({
    queryKey: ['deviceTypes'],
    queryFn: api.listDeviceTypes,
    staleTime: LOOKUP_STALE,
  })
}

export function useCreateDeviceType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: DeviceTypeCreate) => api.createDeviceType(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['deviceTypes'] }) },
  })
}

export function useUpdateDeviceType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<DeviceTypeCreate> }) =>
      api.updateDeviceType(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['deviceTypes'] }) },
  })
}

export function useDeleteDeviceType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.deleteDeviceType(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['deviceTypes'] }) },
  })
}

// --- Manufacturers ---

export function useManufacturers() {
  return useQuery({
    queryKey: ['manufacturers'],
    queryFn: api.listManufacturers,
    staleTime: LOOKUP_STALE,
  })
}

export function useCreateManufacturer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: ManufacturerCreate) => api.createManufacturer(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['manufacturers'] }) },
  })
}

export function useUpdateManufacturer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<ManufacturerCreate> }) =>
      api.updateManufacturer(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['manufacturers'] }) },
  })
}

export function useDeleteManufacturer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.deleteManufacturer(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['manufacturers'] }) },
  })
}

// --- Sites ---

export function useSites() {
  return useQuery({
    queryKey: ['sites'],
    queryFn: api.listSites,
    staleTime: LOOKUP_STALE,
  })
}

export function useCreateSite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: SiteCreate) => api.createSite(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['sites'] }) },
  })
}

export function useUpdateSite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<SiteCreate> }) =>
      api.updateSite(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['sites'] }) },
  })
}

export function useDeleteSite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.deleteSite(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['sites'] }) },
  })
}

// --- Tags ---

export function useTags() {
  return useQuery({
    queryKey: ['tags'],
    queryFn: api.listTags,
    staleTime: LOOKUP_STALE,
  })
}

export function useCreateTag() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: TagCreate) => api.createTag(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tags'] }) },
  })
}

export function useUpdateTag() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<TagCreate> }) =>
      api.updateTag(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tags'] }) },
  })
}

export function useDeleteTag() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.deleteTag(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tags'] }) },
  })
}
