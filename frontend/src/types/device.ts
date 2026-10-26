export type DeviceStatus = 'ACTIVE' | 'IN_MAINTENANCE' | 'RETIRED' | 'SPARE' | 'PLANNED'

// Nested info types returned inside DeviceResponse
export interface DeviceTypeInfo {
  id: number
  name: string
  category: string
  is_schedulable: boolean
}

export interface ManufacturerInfo {
  id: number
  name: string
}

export interface SiteInfo {
  id: number
  name: string
}

export interface TagInfo {
  id: number
  name: string
  color?: string
}

// Full device response from API
export interface InventoryDevice {
  id: number
  oi_id?: string
  name: string
  device_type: DeviceTypeInfo
  manufacturer?: ManufacturerInfo
  model?: string
  serial_number?: string
  status: DeviceStatus
  site?: SiteInfo
  rack?: string
  u_position?: number
  hostname?: string
  mgmt_ip?: string
  polatis_name?: string
  polatis_port_range?: string
  owner_group?: string
  notes?: string
  tags: TagInfo[]
  created_at: string
  updated_at: string
}

// Device create/update payloads
export interface DeviceCreate {
  name: string
  oi_id?: string
  device_type_id: number
  manufacturer_id?: number
  model?: string
  serial_number?: string
  status?: string
  site_id?: number
  rack?: string
  u_position?: number
  hostname?: string
  mgmt_ip?: string
  polatis_name?: string
  polatis_port_range?: string
  owner_group?: string
  notes?: string
}

export type DeviceUpdate = Partial<DeviceCreate>

// Full entity types for lookup tables
export interface DeviceType {
  id: number
  name: string
  category: string
  description?: string
  is_schedulable: boolean
  has_ports: boolean
  created_at: string
  updated_at: string
}

export interface DeviceTypeCreate {
  name: string
  category: string
  description?: string
  is_schedulable?: boolean
  has_ports?: boolean
}

export interface Manufacturer {
  id: number
  name: string
  website?: string
  notes?: string
  created_at: string
  updated_at: string
}

export interface ManufacturerCreate {
  name: string
  website?: string
  notes?: string
}

export interface Site {
  id: number
  name: string
  address?: string
  notes?: string
  created_at: string
  updated_at: string
}

export interface SiteCreate {
  name: string
  address?: string
  notes?: string
}

export interface Tag {
  id: number
  name: string
  description?: string
  color?: string
  created_at: string
}

export interface TagCreate {
  name: string
  description?: string
  color?: string
}

export interface DeviceHistory {
  id: number
  device_id: number
  action: string
  field_name?: string
  old_value?: string
  new_value?: string
  changed_by?: string
  notes?: string
  extra?: Record<string, unknown>
  created_at: string
}

// Simplified device type used by scheduler
export interface Device {
  id: number
  name: string
  status: DeviceStatus
  description?: string
}

// Processed device for the scheduler timeline grid (may represent collapsed group)
export interface SchedulerDevice {
  id: number
  ids: number[]
  name: string
  device_type_name: string
  mgmt_ip?: string
  polatis_name?: string
  status: string
}
