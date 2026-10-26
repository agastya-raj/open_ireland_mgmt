import { Outlet, Navigate } from 'react-router-dom'
import { useAuthStore } from '../stores/auth_store'

export default function AdminGuard() {
  const user = useAuthStore((s) => s.user)

  if (!user?.is_admin) {
    return <Navigate to="/scheduler" replace />
  }

  return <Outlet />
}
