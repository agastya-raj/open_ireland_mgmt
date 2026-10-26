import { useState, useEffect, type FormEvent } from 'react'
import type { DeviceType, DeviceTypeCreate } from '../../../types/device'

const CATEGORIES = ['Optical', 'Electrical', 'Compute', 'Storage', 'Network', 'Other']

interface Props {
  deviceType?: DeviceType
  onSubmit: (data: DeviceTypeCreate) => void
  onCancel: () => void
  loading?: boolean
}

export default function DeviceTypeForm({ deviceType, onSubmit, onCancel, loading }: Props) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [description, setDescription] = useState('')
  const [is_schedulable, setSchedulable] = useState(false)
  const [has_ports, setHasPorts] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (deviceType) {
      setName(deviceType.name)
      setCategory(deviceType.category)
      setDescription(deviceType.description || '')
      setSchedulable(deviceType.is_schedulable)
      setHasPorts(deviceType.has_ports)
    }
  }, [deviceType])

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Name is required'
    if (!category) errs.category = 'Category is required'
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    onSubmit({
      name: name.trim(),
      category,
      description: description.trim() || undefined,
      is_schedulable,
      has_ports,
    })
  }

  const inp = 'block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100'
  const lbl = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1'
  const err = 'text-xs text-red-600 mt-1'

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className={lbl}>Name *</label>
        <input className={inp} value={name} onChange={e => { setName(e.target.value); if (errors.name) setErrors(p => { const n = { ...p }; delete n.name; return n }) }} />
        {errors.name && <p className={err}>{errors.name}</p>}
      </div>
      <div>
        <label className={lbl}>Category *</label>
        <select className={inp} value={category} onChange={e => { setCategory(e.target.value); if (errors.category) setErrors(p => { const n = { ...p }; delete n.category; return n }) }}>
          <option value="">Select...</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        {errors.category && <p className={err}>{errors.category}</p>}
      </div>
      <div>
        <label className={lbl}>Description</label>
        <textarea className={inp} rows={2} value={description} onChange={e => setDescription(e.target.value)} />
      </div>
      <div className="flex gap-6">
        <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
          <input type="checkbox" checked={is_schedulable} onChange={e => setSchedulable(e.target.checked)} className="rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
          Schedulable
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
          <input type="checkbox" checked={has_ports} onChange={e => setHasPorts(e.target.checked)} className="rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
          Has Ports
        </label>
      </div>
      <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-800">
          Cancel
        </button>
        <button type="submit" disabled={loading} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50">
          {loading ? 'Saving...' : deviceType ? 'Update' : 'Create'}
        </button>
      </div>
    </form>
  )
}
