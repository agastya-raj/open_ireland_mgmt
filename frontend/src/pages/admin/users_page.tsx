import { useState } from 'react'
import { useAdminUsers, useToggleAdmin } from '../../features/admin/hooks/use_admin_data'
import { useAuthStore } from '../../stores/auth_store'

const PAGE_SIZE = 50

export default function UsersPage() {
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const currentUser = useAuthStore((s) => s.user)

  const { data, isLoading, isError } = useAdminUsers(debouncedSearch || undefined, PAGE_SIZE, offset)
  const toggleMutation = useToggleAdmin()

  const users = data?.items ?? []
  const total = data?.total ?? 0

  // Simple debounce via timeout ref
  const handleSearchChange = (value: string) => {
    setSearch(value)
    setOffset(0)
    // Use a simple approach: update debounced on every change (small delay is handled by React Query staleTime)
    clearTimeout((handleSearchChange as { _timer?: ReturnType<typeof setTimeout> })._timer)
    ;(handleSearchChange as { _timer?: ReturnType<typeof setTimeout> })._timer = setTimeout(() => {
      setDebouncedSearch(value)
    }, 300)
  }

  return (
    <div>
      <h2 className="mb-6 text-xl font-semibold text-gray-900 dark:text-white">Users</h2>

      <div className="mb-4">
        <input
          type="text"
          placeholder="Search by username or email..."
          value={search}
          onChange={(e) => handleSearchChange(e.target.value)}
          className="w-full max-w-sm rounded border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
        />
      </div>

      {isError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
          Failed to load users.
        </div>
      )}

      {isLoading && (
        <div className="py-12 text-center text-gray-500 dark:text-gray-400">Loading...</div>
      )}

      {!isLoading && users.length === 0 && (
        <div className="rounded-lg border border-gray-200 bg-white p-8 text-center text-gray-500 shadow-sm dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">
          No users found{debouncedSearch ? ` matching "${debouncedSearch}"` : ''}.
        </div>
      )}

      {users.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-900/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Username</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Email</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Admin</th>
                  <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {users.map((user) => {
                  const isSelf = currentUser?.id === user.id
                  return (
                    <tr key={user.id} className="bg-white dark:bg-gray-800">
                      <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-gray-900 dark:text-gray-100">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gray-100 text-xs font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                            {user.username.charAt(0).toUpperCase()}
                          </span>
                          {user.username}
                          {isSelf && (
                            <span className="text-xs text-gray-400">(you)</span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                        {user.email}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm">
                        {user.is_admin ? (
                          <span className="inline-block rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                            Admin
                          </span>
                        ) : (
                          <span className="text-gray-400">User</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm">
                        <button
                          data-agent-action="toggle-admin"
                          data-user-id={user.id}
                          onClick={() =>
                            toggleMutation.mutate({ userId: user.id, isAdmin: !user.is_admin })
                          }
                          disabled={isSelf || toggleMutation.isPending}
                          className={`rounded px-3 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                            user.is_admin
                              ? 'border border-red-300 text-red-700 hover:bg-red-50 dark:border-red-700 dark:text-red-400 dark:hover:bg-red-900/20'
                              : 'border border-blue-300 text-blue-700 hover:bg-blue-50 dark:border-blue-700 dark:text-blue-400 dark:hover:bg-blue-900/20'
                          }`}
                          title={isSelf ? 'Cannot change your own admin status' : undefined}
                        >
                          {user.is_admin ? 'Remove Admin' : 'Make Admin'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {total > PAGE_SIZE && (
            <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-900/50">
              <span className="text-sm text-gray-600 dark:text-gray-400">
                Showing {offset + 1}–{Math.min(offset + PAGE_SIZE, total)} of {total}
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                  disabled={offset === 0}
                  className="rounded border border-gray-300 px-3 py-1 text-sm disabled:opacity-50 dark:border-gray-600"
                >
                  Previous
                </button>
                <button
                  onClick={() => setOffset(offset + PAGE_SIZE)}
                  disabled={offset + PAGE_SIZE >= total}
                  className="rounded border border-gray-300 px-3 py-1 text-sm disabled:opacity-50 dark:border-gray-600"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
