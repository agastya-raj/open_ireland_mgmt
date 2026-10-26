import { useState, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDevices, useCreateDevice, useDeleteDevice } from '../../features/inventory/hooks/use_devices'
import { useDeviceTypes, useManufacturers, useSites } from '../../features/inventory/hooks/use_inventory_data'
import DeviceForm from '../../features/inventory/components/device_form'
import Modal from '../../components/ui/modal'
import { status_color } from '../../utils/color'
import type { DeviceFilters } from '../../api/endpoints/inventory'
import type { DeviceCreate, DeviceStatus } from '../../types/device'

const PAGE_SIZE = 50
const STATUSES: DeviceStatus[] = ['ACTIVE', 'IN_MAINTENANCE', 'RETIRED', 'SPARE', 'PLANNED']

export default function DevicesListPage() {
  const navigate = useNavigate()
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [mfgFilter, setMfgFilter] = useState('')
  const [siteFilter, setSiteFilter] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null)

  const filters = useMemo<DeviceFilters>(() => ({
    search: search || undefined,
    status: statusFilter || undefined,
    device_type_id: typeFilter ? Number(typeFilter) : undefined,
    manufacturer_id: mfgFilter ? Number(mfgFilter) : undefined,
    site_id: siteFilter ? Number(siteFilter) : undefined,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  }), [search, statusFilter, typeFilter, mfgFilter, siteFilter, page])

  const { data: devices, isLoading, error } = useDevices(filters)
  const { data: deviceTypes } = useDeviceTypes()
  const { data: manufacturers } = useManufacturers()
  const { data: sites } = useSites()
  const createMut = useCreateDevice()
  const deleteMut = useDeleteDevice()

  const hasFilters = search || statusFilter || typeFilter || mfgFilter || siteFilter

  const handleCreate = useCallback((data: DeviceCreate) => {
    createMut.mutate(data, {
      onSuccess: () => setShowCreate(false),
    })
  }, [createMut])

  const handleDelete = useCallback((id: number) => {
    deleteMut.mutate(id, {
      onSuccess: () => setDeleteConfirm(null),
    })
  }, [deleteMut])

  const clearFilters = useCallback(() => {
    setSearch('')
    setStatusFilter('')
    setTypeFilter('')
    setMfgFilter('')
    setSiteFilter('')
    setPage(0)
  }, [])

  const sel = 'rounded-md border border-gray-300 px-2 py-1.5 text-sm bg-white dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:border-blue-500 focus:ring-1 focus:ring-blue-500'

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Devices</h1>
        <button onClick={() => setShowCreate(true)} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700">
          Add Device
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-4">
        <input
          className={sel + ' w-64'}
          placeholder="Search devices..."
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(0) }}
        />
        <select className={sel} value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(0) }}>
          <option value="">All Statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
        </select>
        <select className={sel} value={typeFilter} onChange={e => { setTypeFilter(e.target.value); setPage(0) }}>
          <option value="">All Types</option>
          {deviceTypes?.map(dt => <option key={dt.id} value={dt.id}>{dt.name}</option>)}
        </select>
        <select className={sel} value={mfgFilter} onChange={e => { setMfgFilter(e.target.value); setPage(0) }}>
          <option value="">All Manufacturers</option>
          {manufacturers?.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <select className={sel} value={siteFilter} onChange={e => { setSiteFilter(e.target.value); setPage(0) }}>
          <option value="">All Sites</option>
          {sites?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        {hasFilters && (
          <button onClick={clearFilters} className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200">
            Clear filters
          </button>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="mb-4 rounded-md bg-red-50 dark:bg-red-900/20 p-3 text-sm text-red-700 dark:text-red-400">
          {(error as Error).message}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
          <thead className="bg-gray-50 dark:bg-gray-800">
            <tr>
              {['Name', 'Type', 'Manufacturer', 'Status', 'Site', 'Tags', ''].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
            {isLoading ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-gray-500">Loading...</td></tr>
            ) : !devices?.length ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-gray-500">
                {hasFilters ? 'No devices match your filters.' : 'No devices yet. Add one to get started.'}
              </td></tr>
            ) : devices.map(d => (
              <tr
                key={d.id}
                onClick={() => navigate(`/inventory/devices/${d.id}`)}
                className="hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
              >
                <td className="px-4 py-3 text-sm font-medium text-gray-900 dark:text-gray-100">
                  <div>{d.name}</div>
                  {d.oi_id && <div className="text-xs text-gray-500">{d.oi_id}</div>}
                </td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{d.device_type.name}</td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{d.manufacturer?.name || '-'}</td>
                <td className="px-4 py-3 text-sm">
                  <span className={`font-medium ${status_color(d.status)}`}>{d.status.replace(/_/g, ' ')}</span>
                </td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{d.site?.name || '-'}</td>
                <td className="px-4 py-3 text-sm">
                  <div className="flex flex-wrap gap-1">
                    {d.tags.slice(0, 3).map(t => (
                      <span key={t.id} className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300" style={t.color ? { backgroundColor: t.color + '20', color: t.color } : undefined}>
                        {t.name}
                      </span>
                    ))}
                    {d.tags.length > 3 && <span className="text-xs text-gray-500">+{d.tags.length - 3}</span>}
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-right">
                  <button
                    onClick={e => { e.stopPropagation(); setDeleteConfirm(d.id) }}
                    className="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 text-xs"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {devices && devices.length > 0 && (
        <div className="flex items-center justify-between mt-4">
          <span className="text-sm text-gray-600 dark:text-gray-400">
            Showing {page * PAGE_SIZE + 1}-{page * PAGE_SIZE + devices.length} devices
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0}
              className="px-3 py-1.5 text-sm rounded border border-gray-300 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:hover:bg-gray-800 dark:text-gray-300"
            >
              Previous
            </button>
            <button
              onClick={() => setPage(p => p + 1)}
              disabled={devices.length < PAGE_SIZE}
              className="px-3 py-1.5 text-sm rounded border border-gray-300 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:hover:bg-gray-800 dark:text-gray-300"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Create Modal */}
      {showCreate && (
        <Modal title="Add Device" onClose={() => setShowCreate(false)}>
          <DeviceForm
            onSubmit={handleCreate}
            onCancel={() => setShowCreate(false)}
            loading={createMut.isPending}
          />
        </Modal>
      )}

      {/* Delete Confirmation */}
      {deleteConfirm !== null && (
        <Modal title="Delete Device" onClose={() => setDeleteConfirm(null)}>
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
            Are you sure you want to delete this device? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-3">
            <button onClick={() => setDeleteConfirm(null)} className="px-4 py-2 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-800">
              Cancel
            </button>
            <button onClick={() => handleDelete(deleteConfirm)} disabled={deleteMut.isPending} className="px-4 py-2 text-sm rounded-md bg-red-600 text-white hover:bg-red-700 disabled:opacity-50">
              {deleteMut.isPending ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

