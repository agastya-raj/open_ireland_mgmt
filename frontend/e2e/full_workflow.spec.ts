import { test, expect } from '@playwright/test'

const BASE = 'http://localhost:5173'
const API = 'http://localhost:8000'

const ADMIN_USER = { username: 'testadmin', email: 'admin@test.com', password: 'testpass123' }
const REGULAR_USER = { username: 'testuser', email: 'user@test.com', password: 'testpass123' }

// ─── Helper: seed data via API ─────────────────────────────────────────────

async function apiPost(path: string, body: unknown, cookie?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (cookie) headers['Cookie'] = cookie
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })
  const setCookie = res.headers.get('set-cookie')
  const data = await res.json().catch(() => null)
  return { status: res.status, data, cookie: setCookie }
}

async function apiGet(path: string, cookie?: string) {
  const headers: Record<string, string> = {}
  if (cookie) headers['Cookie'] = cookie
  const res = await fetch(`${API}${path}`, { headers })
  return { status: res.status, data: await res.json().catch(() => null) }
}

// ─── Test Suite ─────────────────────────────────────────────────────────────

test.describe.serial('Full E2E Workflow', () => {
  let adminCookie: string
  let deviceTypeId: number
  let deviceId: number

  test('1. Health check — backend is running', async () => {
    const res = await fetch(`${API}/health`)
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.status).toBe('ok')
  })

  test('2. Register admin user via API', async () => {
    const result = await apiPost('/api/auth/register-admin', {
      username: ADMIN_USER.username,
      email: ADMIN_USER.email,
      password: ADMIN_USER.password,
      password2: ADMIN_USER.password,
      admin_secret: 'change-me-in-production',
    })
    expect(result.status).toBe(200)
    expect(result.data.is_admin).toBe(true)
    adminCookie = result.cookie!
  })

  test('3. Seed device type + device via API', async () => {
    // Create device type
    const dtRes = await apiPost('/api/device-types', {
      name: 'Transponder',
      category: 'optical',
      is_schedulable: true,
      has_ports: true,
    }, adminCookie)
    expect(dtRes.status).toBe(201)
    deviceTypeId = dtRes.data.id

    // Create device
    const devRes = await apiPost('/api/devices', {
      name: 'cassini_1',
      device_type_id: deviceTypeId,
      status: 'ACTIVE',
      polatis_name: 'cassini_1',
    }, adminCookie)
    expect(devRes.status).toBe(201)
    deviceId = devRes.data.id
  })

  test('4. Login page renders with glassmorphism', async ({ page }) => {
    await page.goto(`${BASE}/login`)
    await page.waitForSelector('h1')

    const title = page.locator('h1')
    await expect(title).toHaveText('Open Ireland Lab')

    const subtitle = page.locator('text=Scheduler & Inventory Management')
    await expect(subtitle).toBeVisible()

    // Verify glass-card styling
    const card = page.locator('.glass-card')
    await expect(card).toBeVisible()

    // Verify mode tabs exist (use first() to distinguish from submit button)
    await expect(page.getByRole('button', { name: 'Sign In' }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Register' })).toBeVisible()
  })

  test('5. Register a regular user via UI', async ({ page }) => {
    await page.goto(`${BASE}/login`)
    await page.waitForSelector('h1')

    // Switch to register mode
    await page.click('button:has-text("Register")')

    // Fill form
    await page.fill('#username', REGULAR_USER.username)
    await page.fill('#email', REGULAR_USER.email)
    await page.fill('#password', REGULAR_USER.password)

    // Submit
    await page.click('button[type="submit"]')

    // Should see success message
    await expect(page.locator('text=Account created')).toBeVisible({ timeout: 5000 })
  })

  test('6. Login as regular user via UI', async ({ page }) => {
    await page.goto(`${BASE}/login`)
    await page.waitForSelector('h1')

    await page.fill('#username', REGULAR_USER.username)
    await page.fill('#password', REGULAR_USER.password)
    await page.click('button[type="submit"]')

    // Should redirect to scheduler
    await page.waitForURL('**/scheduler', { timeout: 5000 })

    // Should show the scheduler layout
    await expect(page.locator('text=Scheduler')).toBeVisible({ timeout: 5000 })
  })

  test('7. Scheduler page shows timeline with device', async ({ page }) => {
    // Login first
    await page.goto(`${BASE}/login`)
    await page.waitForSelector('h1')
    await page.fill('#username', REGULAR_USER.username)
    await page.fill('#password', REGULAR_USER.password)
    await page.click('button[type="submit"]')
    await page.waitForURL('**/scheduler', { timeout: 10000 })

    // Should see the device in the timeline
    await expect(page.getByText('cassini_1', { exact: true })).toBeVisible({ timeout: 10000 })

    // Should see the filters panel with Quick Book
    await expect(page.locator('text=Quick Book')).toBeVisible()

    // Should see the booking cart panel
    await expect(page.locator('text=Booking Cart')).toBeVisible()

    // Should see week navigation
    await expect(page.locator('button[aria-label="Next week"]')).toBeVisible()
  })

  test('8. Create a booking via API', async () => {
    // Register regular user and get cookie
    const loginRes = await apiPost('/api/auth/login', {
      username: REGULAR_USER.username,
      password: REGULAR_USER.password,
    })
    expect(loginRes.status).toBe(200)
    const userCookie = loginRes.cookie!

    // Get today's date
    const today = new Date()
    const dateStr = today.toISOString().split('T')[0]

    // Create booking
    const bookRes = await apiPost('/api/bookings', {
      bookings: [{ device_id: deviceId, dates: [dateStr], collaborators: [] }],
      comment: 'E2E test booking',
    }, userCookie)
    expect(bookRes.status).toBe(200)
    expect(bookRes.data.count).toBe(1)
  })

  test('9. Navigate to inventory — devices list', async ({ page }) => {
    await page.goto(`${BASE}/login`)
    await page.fill('#username', ADMIN_USER.username)
    await page.fill('#password', ADMIN_USER.password)
    await page.click('button[type="submit"]')
    await page.waitForURL('**/scheduler', { timeout: 5000 })

    // Navigate to inventory
    await page.goto(`${BASE}/inventory`)
    await page.waitForSelector('h1')

    await expect(page.locator('h1:has-text("Devices")')).toBeVisible({ timeout: 5000 })

    // Should see the seeded device
    await expect(page.getByText('cassini_1', { exact: true })).toBeVisible({ timeout: 5000 })
  })

  test('10. Navigate to inventory — device types', async ({ page }) => {
    // Login as admin
    await page.goto(`${BASE}/login`)
    await page.fill('#username', ADMIN_USER.username)
    await page.fill('#password', ADMIN_USER.password)
    await page.click('button[type="submit"]')
    await page.waitForURL('**/scheduler', { timeout: 5000 })

    await page.goto(`${BASE}/inventory/device-types`)
    await page.waitForSelector('h1')

    await expect(page.locator('h1:has-text("Device Types")')).toBeVisible({ timeout: 5000 })
    await expect(page.getByRole('cell', { name: 'Transponder', exact: true })).toBeVisible({ timeout: 5000 })
  })

  test('11. Admin dashboard shows stats', async ({ page }) => {
    await page.goto(`${BASE}/login`)
    await page.fill('#username', ADMIN_USER.username)
    await page.fill('#password', ADMIN_USER.password)
    await page.click('button[type="submit"]')
    await page.waitForURL('**/scheduler', { timeout: 5000 })

    await page.goto(`${BASE}/admin/dashboard`)

    // Should show dashboard stats
    await expect(page.locator('text=Total Devices')).toBeVisible({ timeout: 5000 })
    await expect(page.locator('text=Pending Bookings')).toBeVisible({ timeout: 5000 })
    await expect(page.locator('text=Total Users')).toBeVisible({ timeout: 5000 })
  })

  test('12. Admin approvals page shows pending booking', async ({ page }) => {
    await page.goto(`${BASE}/login`)
    await page.fill('#username', ADMIN_USER.username)
    await page.fill('#password', ADMIN_USER.password)
    await page.click('button[type="submit"]')
    await page.waitForURL('**/scheduler', { timeout: 5000 })

    await page.goto(`${BASE}/admin/approvals`)

    // Should see the pending booking
    await expect(page.locator('text=testuser')).toBeVisible({ timeout: 5000 })
    await expect(page.getByText('cassini_1', { exact: true })).toBeVisible({ timeout: 5000 })

    // Should see approve/reject buttons
    await expect(page.locator('button:has-text("Approve")')).toBeVisible()
    await expect(page.locator('button:has-text("Reject")')).toBeVisible()
  })

  test('13. Admin approves the booking', async ({ page }) => {
    await page.goto(`${BASE}/login`)
    await page.fill('#username', ADMIN_USER.username)
    await page.fill('#password', ADMIN_USER.password)
    await page.click('button[type="submit"]')
    await page.waitForURL('**/scheduler', { timeout: 5000 })

    await page.goto(`${BASE}/admin/approvals`)

    // Wait for booking to appear
    await expect(page.locator('text=testuser')).toBeVisible({ timeout: 5000 })

    // Click approve
    await page.click('button:has-text("Approve")')

    // Booking should disappear from pending list (or show no pending)
    await expect(page.locator('text=No pending bookings')).toBeVisible({ timeout: 5000 })
  })

  test('14. Admin users page shows both users', async ({ page }) => {
    await page.goto(`${BASE}/login`)
    await page.fill('#username', ADMIN_USER.username)
    await page.fill('#password', ADMIN_USER.password)
    await page.click('button[type="submit"]')
    await page.waitForURL('**/scheduler', { timeout: 5000 })

    await page.goto(`${BASE}/admin/users`)

    // Check users in the table rows
    await expect(page.locator('tr:has-text("testadmin")')).toBeVisible({ timeout: 5000 })
    await expect(page.locator('tr:has-text("testuser")')).toBeVisible({ timeout: 5000 })

    // Admin badge should be visible
    await expect(page.locator('text=Admin').first()).toBeVisible()
  })

  test('15. Verify tcdona3 access check API', async () => {
    const res = await apiGet(`/api/access/check?devices=cassini_1&user=${REGULAR_USER.username}`)
    expect(res.status).toBe(200)
    // cassini_1 should be in allowed (booking was approved for today)
    expect(res.data.allowed).toContain('cassini_1')
  })

  test('16. Dark mode toggle works on login page', async ({ page }) => {
    await page.goto(`${BASE}/login`)
    await page.waitForSelector('h1')

    // Click the theme toggle button
    const toggleBtn = page.locator('button[aria-label="Toggle dark mode"]')
    await expect(toggleBtn).toBeVisible()
    await toggleBtn.click()

    // Wait for dark class to appear on html element
    await page.waitForTimeout(300)
    const htmlClass = await page.locator('html').getAttribute('class')
    expect(htmlClass).toContain('dark')
  })

  test('17. Inventory sidebar navigation works', async ({ page }) => {
    await page.goto(`${BASE}/login`)
    await page.fill('#username', ADMIN_USER.username)
    await page.fill('#password', ADMIN_USER.password)
    await page.click('button[type="submit"]')
    await page.waitForURL('**/scheduler', { timeout: 5000 })

    // Navigate to inventory
    await page.goto(`${BASE}/inventory`)
    await expect(page.locator('h1:has-text("Devices")')).toBeVisible({ timeout: 5000 })

    // Click Device Types in sidebar
    await page.click('a:has-text("Device Types")')
    await expect(page.locator('h1:has-text("Device Types")')).toBeVisible({ timeout: 5000 })

    // Click Manufacturers in sidebar
    await page.click('a:has-text("Manufacturers")')
    await expect(page.locator('h1:has-text("Manufacturers")')).toBeVisible({ timeout: 5000 })

    // Click Sites in sidebar
    await page.click('a:has-text("Sites")')
    await expect(page.locator('h1:has-text("Sites")')).toBeVisible({ timeout: 5000 })

    // Click Tags in sidebar
    await page.click('a:has-text("Tags")')
    await expect(page.locator('h1:has-text("Tags")')).toBeVisible({ timeout: 5000 })
  })

  test('18. Unauthenticated access redirects to login', async ({ page }) => {
    await page.goto(`${BASE}/scheduler`)
    await page.waitForURL('**/login', { timeout: 5000 })
    await expect(page.locator('h1:has-text("Open Ireland Lab")')).toBeVisible()
  })

  test('19. Non-admin cannot access admin pages', async ({ page }) => {
    await page.goto(`${BASE}/login`)
    await page.fill('#username', REGULAR_USER.username)
    await page.fill('#password', REGULAR_USER.password)
    await page.click('button[type="submit"]')
    await page.waitForURL('**/scheduler', { timeout: 5000 })

    // Try to access admin - should redirect
    await page.goto(`${BASE}/admin/dashboard`)
    // Should not see admin content (redirected to scheduler or shows unauthorized)
    await page.waitForTimeout(2000)
    const url = page.url()
    // Should not be on admin page
    expect(url).not.toContain('/admin/dashboard')
  })
})
