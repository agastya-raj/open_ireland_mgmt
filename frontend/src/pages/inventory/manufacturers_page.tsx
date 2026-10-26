import { useState, useCallback, useMemo } from 'react'
import { useManufacturers, useCreateManufacturer, useUpdateManufacturer, useDeleteManufacturer } from '../../features/inventory/hooks/use_inventory_data'
import LookupTableForm, { type FieldConfig } from '../../features/inventory/components/lookup_table_form'
import Modal from '../../components/ui/modal'
import type { Manufacturer, ManufacturerCreate } from '../../types/device'

const FIELDS: FieldConfig[] = [
  { name: 'name', label: 'Name', required: true },
  { name: 'website', label: 'Website', type: 'url', placeholder: 'https://...' },
  { name: 'notes', label: 'Notes', type: 'textarea' },
]

export default function ManufacturersPage() {
  const { data: manufacturers, isLoading, error } = useManufacturers()
  const createMut = useCreateManufacturer()
  const updateMut = useUpdateManufacturer()
  const deleteMut = useDeleteManufacturer()

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Manufacturer | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<Manufacturer | null>(null)

  const editValues = useMemo(() => {
    if (!editing) return undefined
    return { name: editing.name, website: editing.website || '', notes: editing.notes || '' }
  }, [editing])

  const handleCreate = useCallback((data: Record<string, string>) => {
    createMut.mutate(data as unknown as ManufacturerCreate, { onSuccess: () => setShowForm(false) })
  }, [createMut])

  const handleUpdate = useCallback((data: Record<string, string>) => {
    if (!editing) return
    updateMut.mutate({ id: editing.id, data: data as unknown as Partial<ManufacturerCreate> }, { onSuccess: () => setEditing(null) })
  }, [updateMut, editing])

  const handleDelete = useCallback(() => {
    if (!deleteConfirm) return
    deleteMut.mutate(deleteConfirm.id, { onSuccess: () => setDeleteConfirm(null) })
  }, [deleteMut, deleteConfirm])

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Manufacturers</h1>
        <button onClick={() => setShowForm(true)} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700">
          Add Manufacturer
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-md bg-red-50 dark:bg-red-900/20 p-3 text-sm text-red-700 dark:text-red-400">
          {(error as Error).message}
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
          <thead className="bg-gray-50 dark:bg-gray-800">
            <tr>
              {['Name', 'Website', 'Notes', ''].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
            {isLoading ? (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-sm text-gray-500">Loading...</td></tr>
            ) : !manufacturers?.length ? (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-sm text-gray-500">No manufacturers yet.</td></tr>
            ) : manufacturers.map(m => (
              <tr key={m.id} className="hover:bg-gray-50 dark:hover:bg-gray-800">
                <td className="px-4 py-3 text-sm font-medium text-gray-900 dark:text-gray-100">{m.name}</td>
                <td className="px-4 py-3 text-sm">
                  {m.website ? (
                    <a href={m.website} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline dark:text-blue-400">{m.website}</a>
                  ) : '-'}
                </td>
                <td className="px-4 py-3 text-sm text-gray-500 max-w-xs truncate">{m.notes || '-'}</td>
                <td className="px-4 py-3 text-sm text-right space-x-3">
                  <button onClick={() => setEditing(m)} className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300">Edit</button>
                  <button onClick={() => setDeleteConfirm(m)} className="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && (
        <Modal title="Add Manufacturer" onClose={() => setShowForm(false)}>
          <LookupTableForm fields={FIELDS} onSubmit={handleCreate} onCancel={() => setShowForm(false)} loading={createMut.isPending} />
        </Modal>
      )}

      {editing && (
        <Modal title="Edit Manufacturer" onClose={() => setEditing(null)}>
          <LookupTableForm fields={FIELDS} values={editValues} onSubmit={handleUpdate} onCancel={() => setEditing(null)} loading={updateMut.isPending} />
        </Modal>
      )}

      {deleteConfirm && (
        <Modal title="Delete Manufacturer" onClose={() => setDeleteConfirm(null)}>
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
            Delete <strong>{deleteConfirm.name}</strong>? This cannot be undone.
          </p>
          <div className="flex justify-end gap-3">
            <button onClick={() => setDeleteConfirm(null)} className="px-4 py-2 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-800">Cancel</button>
            <button onClick={handleDelete} disabled={deleteMut.isPending} className="px-4 py-2 text-sm rounded-md bg-red-600 text-white hover:bg-red-700 disabled:opacity-50">
              {deleteMut.isPending ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
