import { apiClient } from '../client'
import type { InventoryDevice } from '../../types/device'

export function getDevices() {
  return apiClient.get<InventoryDevice[]>('/devices')
}

export function getDevice(id: number) {
  return apiClient.get<InventoryDevice>(`/devices/${id}`)
}

export function getSchedulerDevices() {
  return apiClient.get<InventoryDevice[]>('/devices?schedulable_only=true')
}
