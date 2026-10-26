import { useState, useEffect, type FormEvent } from 'react'

export interface FieldConfig {
  name: string
  label: string
  type?: 'text' | 'textarea' | 'url' | 'color'
  required?: boolean
  placeholder?: string
}

interface Props {
  fields: FieldConfig[]
  values?: Record<string, string>
  onSubmit: (data: Record<string, string>) => void
  onCancel: () => void
  loading?: boolean
  submitLabel?: string
}

export default function LookupTableForm({ fields, values, onSubmit, onCancel, loading, submitLabel }: Props) {
  const [form, setForm] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    const initial: Record<string, string> = {}
    for (const f of fields) {
      initial[f.name] = values?.[f.name] || ''
    }
    setForm(initial)
  }, [values, fields])

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    for (const f of fields) {
      if (f.required && !form[f.name]?.trim()) {
        errs[f.name] = `${f.label} is required`
      }
      if (f.type === 'url' && form[f.name]?.trim()) {
        try { new URL(form[f.name]) } catch { errs[f.name] = 'Invalid URL' }
      }
      if (f.type === 'color' && form[f.name]?.trim() && !/^#[0-9A-Fa-f]{6}$/.test(form[f.name])) {
        errs[f.name] = 'Must be a hex color (e.g. #FF5733)'
      }
    }
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    const data: Record<string, string> = {}
    for (const f of fields) {
      const v = form[f.name]?.trim()
      if (v) data[f.name] = v
    }
    onSubmit(data)
  }

  function set(name: string, value: string) {
    setForm(prev => ({ ...prev, [name]: value }))
    if (errors[name]) setErrors(prev => { const n = { ...prev }; delete n[name]; return n })
  }

  const inp = 'block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100'
  const lbl = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1'
  const err = 'text-xs text-red-600 mt-1'

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {fields.map(f => (
        <div key={f.name}>
          <label className={lbl}>{f.label}{f.required ? ' *' : ''}</label>
          {f.type === 'textarea' ? (
            <textarea className={inp} rows={2} value={form[f.name] || ''} onChange={e => set(f.name, e.target.value)} placeholder={f.placeholder} />
          ) : f.type === 'color' ? (
            <div className="flex gap-2 items-center">
              <input className={inp + ' flex-1'} value={form[f.name] || ''} onChange={e => set(f.name, e.target.value)} placeholder={f.placeholder || '#FF5733'} />
              <input type="color" value={form[f.name] || '#3B82F6'} onChange={e => set(f.name, e.target.value)} className="h-9 w-9 rounded border border-gray-300 cursor-pointer" />
              {form[f.name] && (
                <span className="inline-block h-6 w-6 rounded-full border border-gray-300" style={{ backgroundColor: form[f.name] }} />
              )}
            </div>
          ) : (
            <input className={inp} type={f.type === 'url' ? 'url' : 'text'} value={form[f.name] || ''} onChange={e => set(f.name, e.target.value)} placeholder={f.placeholder} />
          )}
          {errors[f.name] && <p className={err}>{errors[f.name]}</p>}
        </div>
      ))}
      <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-800">
          Cancel
        </button>
        <button type="submit" disabled={loading} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50">
          {loading ? 'Saving...' : submitLabel || (values ? 'Update' : 'Create')}
        </button>
      </div>
    </form>
  )
}
