import { createBrowserRouter, Navigate } from 'react-router-dom'
import AuthGuard from './auth_guard'
import AdminGuard from './admin_guard'
import AppLayout from './app_layout'
import InventoryLayout from './inventory_layout'
import AdminLayout from './admin_layout'
import LoginPage from '../pages/login_page'
import SchedulerPage from '../pages/scheduler_page'
import MyBookingsPage from '../pages/my_bookings_page'
import DevicesListPage from '../pages/inventory/devices_list_page'
import DeviceDetailPage from '../pages/inventory/device_detail_page'
import DeviceTypesPage from '../pages/inventory/device_types_page'
import ManufacturersPage from '../pages/inventory/manufacturers_page'
import SitesPage from '../pages/inventory/sites_page'
import TagsPage from '../pages/inventory/tags_page'
import DashboardPage from '../pages/admin/dashboard_page'
import ApprovalsPage from '../pages/admin/approvals_page'
import BookingsPage from '../pages/admin/bookings_page'
import UsersPage from '../pages/admin/users_page'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Navigate to="/scheduler" replace />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    element: <AuthGuard />,
    children: [
      {
        element: <AppLayout />,
        children: [
          {
            path: '/scheduler',
            element: <SchedulerPage />,
          },
          {
            path: '/my-bookings',
            element: <MyBookingsPage />,
          },
          {
            path: '/inventory',
            element: <InventoryLayout />,
            children: [
              {
                index: true,
                element: <DevicesListPage />,
              },
              {
                path: 'devices/:id',
                element: <DeviceDetailPage />,
              },
              {
                path: 'device-types',
                element: <DeviceTypesPage />,
              },
              {
                path: 'manufacturers',
                element: <ManufacturersPage />,
              },
              {
                path: 'sites',
                element: <SitesPage />,
              },
              {
                path: 'tags',
                element: <TagsPage />,
              },
            ],
          },
          {
            element: <AdminGuard />,
            children: [
              {
                path: '/admin',
                element: <AdminLayout />,
                children: [
                  {
                    index: true,
                    element: <Navigate to="/admin/dashboard" replace />,
                  },
                  {
                    path: 'dashboard',
                    element: <DashboardPage />,
                  },
                  {
                    path: 'approvals',
                    element: <ApprovalsPage />,
                  },
                  {
                    path: 'bookings',
                    element: <BookingsPage />,
                  },
                  {
                    path: 'users',
                    element: <UsersPage />,
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
])
