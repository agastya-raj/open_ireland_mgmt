import { useState, useEffect, type FormEvent } from 'react'
import { useDeviceTypes, useManufacturers, useSites } from '../hooks/use_inventory_data'
import type { InventoryDevice, DeviceCreate, DeviceStatus } from '../../../types/device'

const STATUSES: DeviceStatus[] = ['ACTIVE', 'IN_MAINTENANCE', 'RETIRED', 'SPARE', 'PLANNED']

interface Props {
  device?: InventoryDevice
  onSubmit: (data: DeviceCreate) => void
  onCancel: () => void
  loading?: boolean
}

export default function DeviceForm({ device, onSubmit, onCancel, loading }: Props) {
  const { data: deviceTypes } = useDeviceTypes()
  const { data: manufacturers } = useManufacturers()
  const { data: sites } = useSites()

  const [form, setForm] = useState({
    name: '',
    oi_id: '',
    device_type_id: 0,
    manufacturer_id: 0,
    model: '',
    serial_number: '',
    status: 'ACTIVE' as string,
    site_id: 0,
    rack: '',
    u_position: '' as string | number,
    hostname: '',
    mgmt_ip: '',
    polatis_name: '',
    polatis_port_range: '',
    owner_group: '',
    notes: '',
  })

  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (device) {
      setForm({
        name: device.name,
        oi_id: device.oi_id || '',
        device_type_id: device.device_type.id,
        manufacturer_id: device.manufacturer?.id || 0,
        model: device.model || '',
        serial_number: device.serial_number || '',
        status: device.status,
        site_id: device.site?.id || 0,
        rack: device.rack || '',
        u_position: device.u_position ?? '',
        hostname: device.hostname || '',
        mgmt_ip: device.mgmt_ip || '',
        polatis_name: device.polatis_name || '',
        polatis_port_range: device.polatis_port_range || '',
        owner_group: device.owner_group || '',
        notes: device.notes || '',
      })
    }
  }, [device])

  function validate(): boolean {
    const errs: Record<string, string> = {}
    if (!form.name.trim()) errs.name = 'Name is required'
    if (!form.device_type_id) errs.device_type_id = 'Device type is required'
    if (form.mgmt_ip && !/^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/.test(form.mgmt_ip)) {
      errs.mgmt_ip = 'Invalid IP address'
    }
    if (form.u_position !== '' && (Number(form.u_position) < 0 || !Number.isInteger(Number(form.u_position)))) {
      errs.u_position = 'Must be a non-negative integer'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!validate()) return

    const payload: DeviceCreate = {
      name: form.name.trim(),
      oi_id: form.oi_id.trim() || undefined,
      device_type_id: form.device_type_id,
      manufacturer_id: form.manufacturer_id || undefined,
      model: form.model.trim() || undefined,
      serial_number: form.serial_number.trim() || undefined,
      status: form.status,
      site_id: form.site_id || undefined,
      rack: form.rack.trim() || undefined,
      u_position: form.u_position !== '' ? Number(form.u_position) : undefined,
      hostname: form.hostname.trim() || undefined,
      mgmt_ip: form.mgmt_ip.trim() || undefined,
      polatis_name: form.polatis_name.trim() || undefined,
      polatis_port_range: form.polatis_port_range.trim() || undefined,
      owner_group: form.owner_group.trim() || undefined,
      notes: form.notes.trim() || undefined,
    }
    onSubmit(payload)
  }

  function set(field: string, value: unknown) {
    setForm(prev => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors(prev => { const n = { ...prev }; delete n[field]; return n })
  }

  const inp = 'block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100'
  const lbl = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1'
  const err = 'text-xs text-red-600 mt-1'

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {Object.keys(errors).length > 0 && (
        <div className="rounded-md bg-red-50 dark:bg-red-900/20 p-3 text-sm text-red-700 dark:text-red-400">
          Please fix the errors below.
        </div>
      )}

      {/* Basic Info */}
      <fieldset>
        <legend className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">Basic Info</legend>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={lbl}>Name *</label>
            <input className={inp} value={form.name} onChange={e => set('name', e.target.value)} />
            {errors.name && <p className={err}>{errors.name}</p>}
          </div>
          <div>
            <label className={lbl}>OI ID</label>
            <input className={inp} value={form.oi_id} onChange={e => set('oi_id', e.target.value)} placeholder="e.g. OI-DEV-000123" />
          </div>
          <div>
            <label className={lbl}>Device Type *</label>
            <select className={inp} value={form.device_type_id || ''} onChange={e => set('device_type_id', Number(e.target.value))}>
              <option value="">Select...</option>
              {deviceTypes?.map(dt => <option key={dt.id} value={dt.id}>{dt.name}</option>)}
            </select>
            {errors.device_type_id && <p className={err}>{errors.device_type_id}</p>}
          </div>
          <div>
            <label className={lbl}>Manufacturer</label>
            <select className={inp} value={form.manufacturer_id || ''} onChange={e => set('manufacturer_id', e.target.value ? Number(e.target.value) : 0)}>
              <option value="">None</option>
              {manufacturers?.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl}>Model</label>
            <input className={inp} value={form.model} onChange={e => set('model', e.target.value)} />
          </div>
          <div>
            <label className={lbl}>Serial Number</label>
            <input className={inp} value={form.serial_number} onChange={e => set('serial_number', e.target.value)} />
          </div>
        </div>
      </fieldset>

      {/* Status & Location */}
      <fieldset>
        <legend className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">Status & Location</legend>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={lbl}>Status</label>
            <select className={inp} value={form.status} onChange={e => set('status', e.target.value)}>
              {STATUSES.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl}>Site</label>
            <select className={inp} value={form.site_id || ''} onChange={e => set('site_id', e.target.value ? Number(e.target.value) : 0)}>
              <option value="">None</option>
              {sites?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl}>Rack</label>
            <input className={inp} value={form.rack} onChange={e => set('rack', e.target.value)} />
          </div>
          <div>
            <label className={lbl}>U Position</label>
            <input className={inp} type="number" min="0" value={form.u_position} onChange={e => set('u_position', e.target.value)} />
            {errors.u_position && <p className={err}>{errors.u_position}</p>}
          </div>
        </div>
      </fieldset>

      {/* Network */}
      <fieldset>
        <legend className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">Network</legend>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={lbl}>Hostname</label>
            <input className={inp} value={form.hostname} onChange={e => set('hostname', e.target.value)} />
          </div>
          <div>
            <label className={lbl}>Management IP</label>
            <input className={inp} value={form.mgmt_ip} onChange={e => set('mgmt_ip', e.target.value)} placeholder="e.g. 192.168.1.1" />
            {errors.mgmt_ip && <p className={err}>{errors.mgmt_ip}</p>}
          </div>
        </div>
      </fieldset>

      {/* Polatis */}
      <fieldset>
        <legend className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">Polatis</legend>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={lbl}>Polatis Name</label>
            <input className={inp} value={form.polatis_name} onChange={e => set('polatis_name', e.target.value)} />
          </div>
          <div>
            <label className={lbl}>Polatis Port Range</label>
            <input className={inp} value={form.polatis_port_range} onChange={e => set('polatis_port_range', e.target.value)} />
          </div>
        </div>
      </fieldset>

      {/* Other */}
      <fieldset>
        <legend className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">Other</legend>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={lbl}>Owner Group</label>
            <input className={inp} value={form.owner_group} onChange={e => set('owner_group', e.target.value)} />
          </div>
        </div>
        <div className="mt-4">
          <label className={lbl}>Notes</label>
          <textarea className={inp} rows={3} value={form.notes} onChange={e => set('notes', e.target.value)} />
        </div>
      </fieldset>

      {/* Actions */}
      <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-800">
          Cancel
        </button>
        <button type="submit" disabled={loading} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50">
          {loading ? 'Saving...' : device ? 'Update Device' : 'Create Device'}
        </button>
      </div>
    </form>
  )
}
