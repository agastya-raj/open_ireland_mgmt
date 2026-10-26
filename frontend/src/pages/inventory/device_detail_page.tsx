import { useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useDevice, useUpdateDevice, useDeleteDevice, useManageTags, useDeviceHistory } from '../../features/inventory/hooks/use_devices'
import { useTags } from '../../features/inventory/hooks/use_inventory_data'
import DeviceForm from '../../features/inventory/components/device_form'
import { status_color } from '../../utils/color'
import { format_datetime } from '../../utils/date'
import Modal from '../../components/ui/modal'
import type { DeviceCreate } from '../../types/device'

type Tab = 'overview' | 'tags' | 'history'

export default function DeviceDetailPage() {
  const { id } = useParams<{ id: string }>()
  const deviceId = Number(id)
  const navigate = useNavigate()

  const { data: device, isLoading, error } = useDevice(deviceId)
  const { data: allTags } = useTags()
  const { data: history } = useDeviceHistory(deviceId)
  const updateMut = useUpdateDevice()
  const deleteMut = useDeleteDevice()
  const tagsMut = useManageTags()

  const [tab, setTab] = useState<Tab>('overview')
  const [showEdit, setShowEdit] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const [addTagId, setAddTagId] = useState('')

  const handleUpdate = useCallback((data: DeviceCreate) => {
    updateMut.mutate({ id: deviceId, data }, {
      onSuccess: () => setShowEdit(false),
    })
  }, [updateMut, deviceId])

  const handleDelete = useCallback(() => {
    deleteMut.mutate(deviceId, {
      onSuccess: () => navigate('/inventory'),
    })
  }, [deleteMut, deviceId, navigate])

  const handleAddTag = useCallback(() => {
    if (!addTagId || !device) return
    const currentIds = device.tags.map(t => t.id)
    tagsMut.mutate({ deviceId, tagIds: [...currentIds, Number(addTagId)] }, {
      onSuccess: () => setAddTagId(''),
    })
  }, [addTagId, device, tagsMut, deviceId])

  const handleRemoveTag = useCallback((tagId: number) => {
    if (!device) return
    const newIds = device.tags.filter(t => t.id !== tagId).map(t => t.id)
    tagsMut.mutate({ deviceId, tagIds: newIds })
  }, [device, tagsMut, deviceId])

  if (isLoading) {
    return <div className="flex items-center justify-center py-20 text-gray-500">Loading device...</div>
  }

  if (error) {
    return (
      <div className="rounded-md bg-red-50 dark:bg-red-900/20 p-4 text-sm text-red-700 dark:text-red-400">
        {(error as Error).message}
      </div>
    )
  }

  if (!device) {
    return <div className="text-center py-20 text-gray-500">Device not found.</div>
  }

  const availableTags = allTags?.filter(t => !device.tags.some(dt => dt.id === t.id)) || []

  const tabBase = 'px-4 py-2 text-sm font-medium border-b-2 transition-colors'
  const tabActive = 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
  const tabInactive = 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'

  return (
    <div>
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <button onClick={() => navigate('/inventory')} className="text-sm text-blue-600 hover:text-blue-800 dark:text-blue-400 mb-2 inline-block">
            &larr; Back to Devices
          </button>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{device.name}</h1>
          {device.oi_id && <p className="text-sm text-gray-500 mt-1">{device.oi_id}</p>}
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowEdit(true)} className="px-4 py-2 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-800">
            Edit
          </button>
          <button onClick={() => setShowDelete(true)} className="px-4 py-2 text-sm rounded-md bg-red-600 text-white hover:bg-red-700">
            Delete
          </button>
        </div>
      </div>

      {/* Status badge */}
      <div className="mb-6">
        <span className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-medium ${status_color(device.status)}`}>
          {device.status.replace(/_/g, ' ')}
        </span>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-gray-700 mb-6">
        <nav className="flex gap-0">
          {(['overview', 'tags', 'history'] as Tab[]).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`${tabBase} ${tab === t ? tabActive : tabInactive}`}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
              {t === 'tags' && ` (${device.tags.length})`}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab content */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <InfoSection title="Basic Info">
            <InfoItem label="Device Type" value={device.device_type.name} />
            <InfoItem label="Category" value={device.device_type.category} />
            <InfoItem label="Manufacturer" value={device.manufacturer?.name} />
            <InfoItem label="Model" value={device.model} />
            <InfoItem label="Serial Number" value={device.serial_number} />
            <InfoItem label="Schedulable" value={device.device_type.is_schedulable ? 'Yes' : 'No'} />
          </InfoSection>

          <InfoSection title="Location">
            <InfoItem label="Site" value={device.site?.name} />
            <InfoItem label="Rack" value={device.rack} />
            <InfoItem label="U Position" value={device.u_position?.toString()} />
          </InfoSection>

          <InfoSection title="Network">
            <InfoItem label="Hostname" value={device.hostname} />
            <InfoItem label="Management IP" value={device.mgmt_ip} />
          </InfoSection>

          {(device.polatis_name || device.polatis_port_range) && (
            <InfoSection title="Polatis">
              <InfoItem label="Polatis Name" value={device.polatis_name} />
              <InfoItem label="Port Range" value={device.polatis_port_range} />
            </InfoSection>
          )}

          <InfoSection title="Metadata">
            <InfoItem label="Owner Group" value={device.owner_group} />
            <InfoItem label="Notes" value={device.notes} />
            <InfoItem label="Created" value={format_datetime(device.created_at)} />
            <InfoItem label="Updated" value={format_datetime(device.updated_at)} />
          </InfoSection>
        </div>
      )}

      {tab === 'tags' && (
        <div>
          {/* Current tags */}
          <div className="flex flex-wrap gap-2 mb-6">
            {device.tags.length === 0 && (
              <p className="text-sm text-gray-500">No tags assigned.</p>
            )}
            {device.tags.map(t => (
              <span
                key={t.id}
                className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-medium bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300"
                style={t.color ? { backgroundColor: t.color + '20', color: t.color } : undefined}
              >
                {t.name}
                <button
                  onClick={() => handleRemoveTag(t.id)}
                  className="ml-1 text-current opacity-60 hover:opacity-100"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </span>
            ))}
          </div>

          {/* Add tag */}
          {availableTags.length > 0 && (
            <div className="flex gap-2 items-center">
              <select
                className="rounded-md border border-gray-300 px-3 py-2 text-sm dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100"
                value={addTagId}
                onChange={e => setAddTagId(e.target.value)}
              >
                <option value="">Select tag to add...</option>
                {availableTags.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <button
                onClick={handleAddTag}
                disabled={!addTagId || tagsMut.isPending}
                className="px-3 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {tagsMut.isPending ? 'Adding...' : 'Add Tag'}
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div>
          {!history?.length ? (
            <p className="text-sm text-gray-500">No history entries.</p>
          ) : (
            <div className="space-y-3">
              {history.map(h => (
                <div key={h.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{h.action}</span>
                      {h.field_name && (
                        <span className="text-sm text-gray-500 ml-2">
                          {h.field_name}: <span className="line-through text-red-500">{h.old_value || '(empty)'}</span> &rarr; <span className="text-green-600">{h.new_value || '(empty)'}</span>
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-gray-400">{format_datetime(h.created_at)}</span>
                  </div>
                  {h.changed_by && <p className="text-xs text-gray-500 mt-1">By: {h.changed_by}</p>}
                  {h.notes && <p className="text-xs text-gray-500 mt-1">{h.notes}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Edit Modal */}
      {showEdit && (
        <Modal title="Edit Device" onClose={() => setShowEdit(false)}>
          <DeviceForm
            device={device}
            onSubmit={handleUpdate}
            onCancel={() => setShowEdit(false)}
            loading={updateMut.isPending}
          />
        </Modal>
      )}

      {/* Delete Confirmation */}
      {showDelete && (
        <Modal title="Delete Device" onClose={() => setShowDelete(false)}>
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
            Are you sure you want to delete <strong>{device.name}</strong>? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-3">
            <button onClick={() => setShowDelete(false)} className="px-4 py-2 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-800">
              Cancel
            </button>
            <button onClick={handleDelete} disabled={deleteMut.isPending} className="px-4 py-2 text-sm rounded-md bg-red-600 text-white hover:bg-red-700 disabled:opacity-50">
              {deleteMut.isPending ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function InfoSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
      <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">{title}</h3>
      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3">
        {children}
      </dl>
    </div>
  )
}

function InfoItem({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <dt className="text-xs text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="text-sm text-gray-900 dark:text-gray-100 mt-0.5">{value || '-'}</dd>
    </div>
  )
}
