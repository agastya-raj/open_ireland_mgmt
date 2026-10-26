import { useState, useCallback } from 'react'
import { useDeviceTypes, useCreateDeviceType, useUpdateDeviceType, useDeleteDeviceType } from '../../features/inventory/hooks/use_inventory_data'
import DeviceTypeForm from '../../features/inventory/components/device_type_form'
import Modal from '../../components/ui/modal'
import type { DeviceType, DeviceTypeCreate } from '../../types/device'

export default function DeviceTypesPage() {
  const { data: types, isLoading, error } = useDeviceTypes()
  const createMut = useCreateDeviceType()
  const updateMut = useUpdateDeviceType()
  const deleteMut = useDeleteDeviceType()

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<DeviceType | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<DeviceType | null>(null)

  const handleCreate = useCallback((data: DeviceTypeCreate) => {
    createMut.mutate(data, { onSuccess: () => setShowForm(false) })
  }, [createMut])

  const handleUpdate = useCallback((data: DeviceTypeCreate) => {
    if (!editing) return
    updateMut.mutate({ id: editing.id, data }, { onSuccess: () => setEditing(null) })
  }, [updateMut, editing])

  const handleDelete = useCallback(() => {
    if (!deleteConfirm) return
    deleteMut.mutate(deleteConfirm.id, { onSuccess: () => setDeleteConfirm(null) })
  }, [deleteMut, deleteConfirm])

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Device Types</h1>
        <button onClick={() => setShowForm(true)} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700">
          Add Device Type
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
              {['Name', 'Category', 'Schedulable', 'Has Ports', 'Description', ''].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
            {isLoading ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-gray-500">Loading...</td></tr>
            ) : !types?.length ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-gray-500">No device types yet.</td></tr>
            ) : types.map(dt => (
              <tr key={dt.id} className="hover:bg-gray-50 dark:hover:bg-gray-800">
                <td className="px-4 py-3 text-sm font-medium text-gray-900 dark:text-gray-100">{dt.name}</td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{dt.category}</td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{dt.is_schedulable ? 'Yes' : 'No'}</td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{dt.has_ports ? 'Yes' : 'No'}</td>
                <td className="px-4 py-3 text-sm text-gray-500 max-w-xs truncate">{dt.description || '-'}</td>
                <td className="px-4 py-3 text-sm text-right space-x-3">
                  <button onClick={() => setEditing(dt)} className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300">Edit</button>
                  <button onClick={() => setDeleteConfirm(dt)} className="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create */}
      {showForm && (
        <Modal title="Add Device Type" onClose={() => setShowForm(false)}>
          <DeviceTypeForm onSubmit={handleCreate} onCancel={() => setShowForm(false)} loading={createMut.isPending} />
        </Modal>
      )}

      {/* Edit */}
      {editing && (
        <Modal title="Edit Device Type" onClose={() => setEditing(null)}>
          <DeviceTypeForm deviceType={editing} onSubmit={handleUpdate} onCancel={() => setEditing(null)} loading={updateMut.isPending} />
        </Modal>
      )}

      {/* Delete */}
      {deleteConfirm && (
        <Modal title="Delete Device Type" onClose={() => setDeleteConfirm(null)}>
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
