import { useEffect } from 'react'
import { Outlet, Navigate } from 'react-router-dom'
import { useAuthStore } from '../stores/auth_store'

export default function AuthGuard() {
  const user = useAuthStore((s) => s.user)
  const is_loading = useAuthStore((s) => s.is_loading)
  const check_session = useAuthStore((s) => s.check_session)

  useEffect(() => {
    check_session()
  }, [check_session])

  if (is_loading) {
    return (
      <div className="min-h-screen flex items-center justify-center glass-panel">
        <div className="animate-pulse space-y-4 w-full max-w-xs text-center">
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mx-auto" />
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mx-auto" />
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-4">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}
