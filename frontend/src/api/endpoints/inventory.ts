import { apiClient } from '../client'
import type {
  InventoryDevice, DeviceCreate, DeviceUpdate, DeviceHistory,
  DeviceType, DeviceTypeCreate,
  Manufacturer, ManufacturerCreate,
  Site, SiteCreate,
  Tag, TagCreate,
} from '../../types/device'

// --- Filters & helpers ---

export interface DeviceFilters {
  device_type_id?: number
  manufacturer_id?: number
  site_id?: number
  status?: string
  schedulable_only?: boolean
  search?: string
  limit?: number
  offset?: number
}

function buildQuery(params: Record<string, unknown>): string {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      qs.set(k, String(v))
    }
  }
  const s = qs.toString()
  return s ? `?${s}` : ''
}

// --- Devices ---

export const listDevices = (filters: DeviceFilters = {}) =>
  apiClient.get<InventoryDevice[]>(`/devices${buildQuery(filters as Record<string, unknown>)}`)

export const getDevice = (id: number) =>
  apiClient.get<InventoryDevice>(`/devices/${id}`)

export const createDevice = (data: DeviceCreate) =>
  apiClient.post<InventoryDevice>('/devices', data)

export const updateDevice = (id: number, data: DeviceUpdate) =>
  apiClient.put<InventoryDevice>(`/devices/${id}`, data)

export const deleteDevice = (id: number) =>
  apiClient.delete<void>(`/devices/${id}`)

export const manageTags = (deviceId: number, tagIds: number[]) =>
  apiClient.put<{ message: string }>(`/devices/${deviceId}/tags`, { tag_ids: tagIds })

export const getDeviceHistory = (deviceId: number) =>
  apiClient.get<DeviceHistory[]>(`/devices/${deviceId}/history`)

// --- Device Types ---

export const listDeviceTypes = () =>
  apiClient.get<DeviceType[]>('/device-types')

export const createDeviceType = (data: DeviceTypeCreate) =>
  apiClient.post<DeviceType>('/device-types', data)

export const updateDeviceType = (id: number, data: Partial<DeviceTypeCreate>) =>
  apiClient.put<DeviceType>(`/device-types/${id}`, data)

export const deleteDeviceType = (id: number) =>
  apiClient.delete<void>(`/device-types/${id}`)

// --- Manufacturers ---

export const listManufacturers = () =>
  apiClient.get<Manufacturer[]>('/manufacturers')

export const createManufacturer = (data: ManufacturerCreate) =>
  apiClient.post<Manufacturer>('/manufacturers', data)

export const updateManufacturer = (id: number, data: Partial<ManufacturerCreate>) =>
  apiClient.put<Manufacturer>(`/manufacturers/${id}`, data)

export const deleteManufacturer = (id: number) =>
  apiClient.delete<void>(`/manufacturers/${id}`)

// --- Sites ---

export const listSites = () =>
  apiClient.get<Site[]>('/sites')

export const createSite = (data: SiteCreate) =>
  apiClient.post<Site>('/sites', data)

export const updateSite = (id: number, data: Partial<SiteCreate>) =>
  apiClient.put<Site>(`/sites/${id}`, data)

export const deleteSite = (id: number) =>
  apiClient.delete<void>(`/sites/${id}`)

// --- Tags ---

export const listTags = () =>
  apiClient.get<Tag[]>('/tags')

export const createTag = (data: TagCreate) =>
  apiClient.post<Tag>('/tags', data)

export const updateTag = (id: number, data: Partial<TagCreate>) =>
  apiClient.put<Tag>(`/tags/${id}`, data)

export const deleteTag = (id: number) =>
  apiClient.delete<void>(`/tags/${id}`)
