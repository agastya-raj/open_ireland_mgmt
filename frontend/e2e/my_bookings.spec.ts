import { test, expect } from '@playwright/test'

const BASE = 'http://localhost:9001'
const API = 'http://localhost:9000'

// Unique usernames per test run to avoid collision with other E2E suites
const RUN_ID = Date.now().toString(36)
const ADMIN_USER = { username: `mb_adm_${RUN_ID}`, email: `mb_adm_${RUN_ID}@test.com`, password: 'testpass123' }
const TEST_USER = { username: `mb_usr_${RUN_ID}`, email: `mb_usr_${RUN_ID}@test.com`, password: 'testpass123' }
const COLLAB_USER = { username: `mb_col_${RUN_ID}`, email: `mb_col_${RUN_ID}@test.com`, password: 'testpass123' }
const ADMIN_SECRET = 'change-me-in-production'

// ─── Helpers ────────────────────────────────────────────────────────────────

async function apiPost(path: string, body: unknown, cookie?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (cookie) headers['Cookie'] = cookie
  const res = await fetch(`${API}${path}`, { method: 'POST', headers, body: JSON.stringify(body) })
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

async function apiPut(path: string, cookie?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (cookie) headers['Cookie'] = cookie
  const res = await fetch(`${API}${path}`, { method: 'PUT', headers })
  return { status: res.status, data: await res.json().catch(() => null) }
}

async function apiDelete(path: string, cookie?: string) {
  const headers: Record<string, string> = {}
  if (cookie) headers['Cookie'] = cookie
  const res = await fetch(`${API}${path}`, { method: 'DELETE', headers })
  return { status: res.status, data: await res.json().catch(() => null) }
}

async function loginUI(page: import('@playwright/test').Page, user: { username: string; password: string }) {
  await page.goto(`${BASE}/login`)
  await page.waitForSelector('#username')
  await page.fill('#username', user.username)
  await page.fill('#password', user.password)
  await page.click('button[type="submit"]')
  await page.waitForURL('**/scheduler', { timeout: 10000 })
}

function futureDate(daysAhead: number) {
  const d = new Date()
  d.setDate(d.getDate() + daysAhead)
  return d.toISOString().split('T')[0]
}

// ─── Test Suite ─────────────────────────────────────────────────────────────

test.describe.serial('My Bookings & Favorites E2E', () => {
  let adminCookie: string
  let userCookie: string
  let collabCookie: string
  let deviceTypeId: number
  let device1Id: number
  let device2Id: number
  let device3Id: number
  let groupedBookingId1: string  // multi-device booking
  let groupedBookingId2: string  // single-device booking

  // ─── Setup: seed data via API ───────────────────────────────────────────

  test('Setup: health check', async () => {
    const res = await fetch(`${API}/health`)
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.status).toBe('ok')
  })

  test('Setup: register admin + users', async () => {
    // Admin
    const adminReg = await apiPost('/api/auth/register-admin', {
      username: ADMIN_USER.username,
      email: ADMIN_USER.email,
      password: ADMIN_USER.password,
      password2: ADMIN_USER.password,
      admin_secret: ADMIN_SECRET,
    })
    expect(adminReg.status).toBe(200)
    adminCookie = adminReg.cookie!

    // Regular user
    const userReg = await apiPost('/api/auth/register', {
      username: TEST_USER.username,
      email: TEST_USER.email,
      password: TEST_USER.password,
      password2: TEST_USER.password,
    })
    expect(userReg.status).toBe(200)
    const userLogin = await apiPost('/api/auth/login', {
      username: TEST_USER.username,
      password: TEST_USER.password,
    })
    expect(userLogin.status).toBe(200)
    userCookie = userLogin.cookie!

    // Collaborator user
    const collabReg = await apiPost('/api/auth/register', {
      username: COLLAB_USER.username,
      email: COLLAB_USER.email,
      password: COLLAB_USER.password,
      password2: COLLAB_USER.password,
    })
    expect(collabReg.status).toBe(200)
    const collabLogin = await apiPost('/api/auth/login', {
      username: COLLAB_USER.username,
      password: COLLAB_USER.password,
    })
    expect(collabLogin.status).toBe(200)
    collabCookie = collabLogin.cookie!
  })

  test('Setup: seed device type + 3 devices', async () => {
    const dtRes = await apiPost('/api/device-types', {
      name: `MBSwitch_${RUN_ID}`,
      category: 'optical',
      is_schedulable: true,
      has_ports: false,
    }, adminCookie)
    expect(dtRes.status).toBe(201)
    deviceTypeId = dtRes.data.id

    const dev1 = await apiPost('/api/devices', {
      name: `mb_alpha_${RUN_ID}`,
      device_type_id: deviceTypeId,
      status: 'ACTIVE',
    }, adminCookie)
    expect(dev1.status).toBe(201)
    device1Id = dev1.data.id

    const dev2 = await apiPost('/api/devices', {
      name: `mb_beta_${RUN_ID}`,
      device_type_id: deviceTypeId,
      status: 'ACTIVE',
    }, adminCookie)
    expect(dev2.status).toBe(201)
    device2Id = dev2.data.id

    const dev3 = await apiPost('/api/devices', {
      name: `mb_gamma_${RUN_ID}`,
      device_type_id: deviceTypeId,
      status: 'ACTIVE',
    }, adminCookie)
    expect(dev3.status).toBe(201)
    device3Id = dev3.data.id
  })

  // ─── Navigation ─────────────────────────────────────────────────────────

  test('1. My Bookings nav tab is visible after login', async ({ page }) => {
    await loginUI(page, TEST_USER)
    const navLink = page.locator('a[href="/my-bookings"]')
    await expect(navLink).toBeVisible({ timeout: 5000 })
    await expect(navLink).toHaveText('My Bookings')
  })

  test('2. Nav tab active styling on My Bookings page', async ({ page }) => {
    await loginUI(page, TEST_USER)
    await page.goto(`${BASE}/my-bookings`)
    await expect(page.locator('h1')).toHaveText('My Bookings', { timeout: 5000 })

    const navLink = page.locator('a[href="/my-bookings"]')
    // Active link has inline backgroundColor set via var(--accent)
    const bgColor = await navLink.evaluate(el => getComputedStyle(el).backgroundColor)
    expect(bgColor).not.toBe('rgba(0, 0, 0, 0)')
  })

  // ─── Empty state ────────────────────────────────────────────────────────

  test('3. My Bookings page — empty state', async ({ page }) => {
    await loginUI(page, TEST_USER)
    await page.goto(`${BASE}/my-bookings`)
    await page.waitForSelector('h1')

    await expect(page.locator('h1')).toHaveText('My Bookings')
    await expect(page.getByText('No bookings yet. Head to the Scheduler to book devices.')).toBeVisible({ timeout: 5000 })
    await expect(page.getByText('Go to Scheduler')).toBeVisible()
  })

  // ─── Create bookings ───────────────────────────────────────────────────

  test('4. Create bookings via API', async () => {
    const d1 = futureDate(1)
    const d2 = futureDate(2)

    // Multi-device booking with collaborator
    const book1 = await apiPost('/api/bookings', {
      bookings: [
        { device_id: device1Id, dates: [d1, d2], collaborators: [COLLAB_USER.username] },
        { device_id: device2Id, dates: [d1, d2], collaborators: [COLLAB_USER.username] },
      ],
      comment: 'Multi-device E2E test',
    }, userCookie)
    expect(book1.status).toBe(200)
    expect(book1.data.count).toBeGreaterThanOrEqual(4)
    groupedBookingId1 = book1.data.grouped_booking_id

    // Single-device booking (no collaborator)
    const book2 = await apiPost('/api/bookings', {
      bookings: [
        { device_id: device3Id, dates: [d1], collaborators: [] },
      ],
      comment: 'Single device test',
    }, userCookie)
    expect(book2.status).toBe(200)
    groupedBookingId2 = book2.data.grouped_booking_id
  })

  // ─── Booking display ───────────────────────────────────────────────────

  test('5. Booking group cards appear on My Bookings', async ({ page }) => {
    await loginUI(page, TEST_USER)
    await page.goto(`${BASE}/my-bookings`)

    // Both device names should be visible
    await expect(page.getByText(`mb_alpha_${RUN_ID}`).first()).toBeVisible({ timeout: 5000 })
    await expect(page.getByText(`mb_gamma_${RUN_ID}`).first()).toBeVisible({ timeout: 5000 })

    // PENDING status badges
    const pendingBadges = page.locator('text=PENDING')
    await expect(pendingBadges.first()).toBeVisible()

    // Comment text
    await expect(page.getByText('Multi-device E2E test')).toBeVisible()
    await expect(page.getByText('Single device test')).toBeVisible()

    // Group ID prefix (first 8 chars uppercase)
    const shortId = groupedBookingId1.slice(0, 8).toUpperCase()
    await expect(page.getByText(`#${shortId}`)).toBeVisible()
  })

  test('6. Subtitle shows active booking count', async ({ page }) => {
    await loginUI(page, TEST_USER)
    await page.goto(`${BASE}/my-bookings`)
    await expect(page.getByText(`mb_alpha_${RUN_ID}`).first()).toBeVisible({ timeout: 5000 })

    // Should show "N active booking(s)"
    await expect(page.getByText(/\d+ active booking/)).toBeVisible({ timeout: 5000 })
  })

  // ─── Filter tabs ────────────────────────────────────────────────────────

  test('7. Filter tabs — All / Active / Past', async ({ page }) => {
    await loginUI(page, TEST_USER)
    await page.goto(`${BASE}/my-bookings`)
    await expect(page.getByText(`mb_alpha_${RUN_ID}`).first()).toBeVisible({ timeout: 5000 })

    // All tab — shows count in button text
    const allTab = page.getByRole('button', { name: /^All/ })
    await expect(allTab).toBeVisible()

    // Active tab — shows count
    const activeTab = page.getByRole('button', { name: /^Active/ })
    await expect(activeTab).toBeVisible()

    // Past tab
    const pastTab = page.getByRole('button', { name: 'Past' })
    await expect(pastTab).toBeVisible()

    // Click Past — no past bookings yet
    await pastTab.click()
    await expect(page.getByText('No past bookings.')).toBeVisible({ timeout: 5000 })

    // Click Active — bookings return
    await activeTab.click()
    await expect(page.getByText(`mb_alpha_${RUN_ID}`).first()).toBeVisible({ timeout: 5000 })

    // Click All — everything visible
    await allTab.click()
    await expect(page.getByText(`mb_alpha_${RUN_ID}`).first()).toBeVisible({ timeout: 5000 })
  })

  // ─── Search ─────────────────────────────────────────────────────────────

  test('8. Search filters bookings by device name', async ({ page }) => {
    await loginUI(page, TEST_USER)
    await page.goto(`${BASE}/my-bookings`)
    await expect(page.getByText(`mb_alpha_${RUN_ID}`).first()).toBeVisible({ timeout: 5000 })

    const searchInput = page.getByPlaceholder('Search devices...')

    // Search for "gamma" — only single-device booking
    await searchInput.fill('gamma')
    await expect(page.getByText(`mb_gamma_${RUN_ID}`).first()).toBeVisible({ timeout: 3000 })
    await expect(page.getByText(`mb_alpha_${RUN_ID}`)).not.toBeVisible({ timeout: 3000 })

    // Search for nonexistent
    await searchInput.fill('zzz_nonexistent_xyz')
    await expect(page.getByText('No bookings match your search.')).toBeVisible({ timeout: 3000 })

    // Clear search — all return
    await searchInput.fill('')
    await expect(page.getByText(`mb_alpha_${RUN_ID}`).first()).toBeVisible({ timeout: 3000 })
  })

  // ─── Expand + details ───────────────────────────────────────────────────

  test('9. Expand group shows device details and Cancel Entire Booking', async ({ page }) => {
    await loginUI(page, TEST_USER)
    await page.goto(`${BASE}/my-bookings`)
    await expect(page.getByText(`mb_alpha_${RUN_ID}`).first()).toBeVisible({ timeout: 5000 })

    // Click expand on first card
    const expandBtn = page.locator('button[title="Expand"]').first()
    await expect(expandBtn).toBeVisible()
    await expandBtn.click()

    // Should see "Cancel Entire Booking" button
    await expect(page.getByRole('button', { name: 'Cancel Entire Booking' })).toBeVisible({ timeout: 3000 })

    // Should see per-day cancel buttons (title="Cancel YYYY-MM-DD")
    const cancelDayBtns = page.locator('button[title^="Cancel "]')
    const count = await cancelDayBtns.count()
    expect(count).toBeGreaterThanOrEqual(1)

    // Should be collapsible
    const collapseBtn = page.locator('button[title="Collapse"]').first()
    await collapseBtn.click()
    await expect(page.getByRole('button', { name: 'Cancel Entire Booking' })).not.toBeVisible({ timeout: 3000 })
  })

  test('10. Cancel individual day from expanded booking', async ({ page }) => {
    await loginUI(page, TEST_USER)
    await page.goto(`${BASE}/my-bookings`)

    // Search for gamma (single-device, simpler to test)
    await page.getByPlaceholder('Search devices...').fill('gamma')
    await expect(page.getByText(`mb_gamma_${RUN_ID}`).first()).toBeVisible({ timeout: 5000 })

    // Expand
    await page.locator('button[title="Expand"]').first().click()
    await expect(page.getByRole('button', { name: 'Cancel Entire Booking' })).toBeVisible({ timeout: 3000 })

    // Accept the upcoming confirm dialog
    page.on('dialog', d => d.accept())

    // Click a per-day cancel button
    const cancelDayBtn = page.locator('button[title^="Cancel "]').first()
    await cancelDayBtn.click()

    // Wait for mutation to complete — status should change to CANCELLED
    await expect(page.getByText('CANCELLED')).toBeVisible({ timeout: 5000 })
  })

  // ─── Cancel entire group ────────────────────────────────────────────────

  test('11. Cancel entire booking group', async ({ page }) => {
    await loginUI(page, TEST_USER)
    await page.goto(`${BASE}/my-bookings`)

    // Search for alpha (multi-device booking)
    await page.getByPlaceholder('Search devices...').fill('alpha')
    await expect(page.getByText(`mb_alpha_${RUN_ID}`).first()).toBeVisible({ timeout: 5000 })

    // Expand
    await page.locator('button[title="Expand"]').first().click()
    await expect(page.getByRole('button', { name: 'Cancel Entire Booking' })).toBeVisible({ timeout: 3000 })

    // Accept confirm dialog
    page.on('dialog', d => d.accept())

    // Cancel entire booking
    await page.getByRole('button', { name: 'Cancel Entire Booking' }).click()

    // Status should change to CANCELLED
    await expect(page.getByText('CANCELLED')).toBeVisible({ timeout: 5000 })
  })

  test('12. Cancelled bookings appear in Past tab', async ({ page }) => {
    await loginUI(page, TEST_USER)
    await page.goto(`${BASE}/my-bookings`)
    await page.waitForSelector('h1')

    // Click Past tab
    await page.getByRole('button', { name: 'Past' }).click()

    // Should see CANCELLED status
    await expect(page.getByText('CANCELLED').first()).toBeVisible({ timeout: 5000 })
  })

  // ─── Collaborator view ─────────────────────────────────────────────────

  test('13. Collaborator sees COLLABORATOR badge', async ({ page }) => {
    await loginUI(page, COLLAB_USER)
    await page.goto(`${BASE}/my-bookings`)
    await expect(page.locator('h1')).toHaveText('My Bookings', { timeout: 5000 })

    // Should see the multi-device booking they were added to
    await expect(page.getByText(`mb_alpha_${RUN_ID}`).first()).toBeVisible({ timeout: 5000 })

    // Should show COLLABORATOR badge
    await expect(page.getByText('COLLABORATOR')).toBeVisible({ timeout: 5000 })
  })

  // ─── Create new bookings for Favorites testing ──────────────────────────

  test('14. Create fresh booking for favorites tests', async () => {
    const d1 = futureDate(3)
    const d2 = futureDate(4)

    const book = await apiPost('/api/bookings', {
      bookings: [
        { device_id: device1Id, dates: [d1, d2], collaborators: [] },
        { device_id: device2Id, dates: [d1, d2], collaborators: [] },
      ],
      comment: 'Favorites test booking',
    }, userCookie)
    expect(book.status).toBe(200)
    expect(book.data.count).toBeGreaterThanOrEqual(4)
  })

  // ─── Save as Favorite ───────────────────────────────────────────────────

  test('15. Save booking as favorite — modal workflow', async ({ page }) => {
    await loginUI(page, TEST_USER)
    await page.goto(`${BASE}/my-bookings`)

    // Wait for the active bookings to appear
    await expect(page.getByText('Favorites test booking')).toBeVisible({ timeout: 5000 })

    // Click star button (only shows on active bookings)
    const starBtn = page.locator('button[title="Save as favorite"]').first()
    await expect(starBtn).toBeVisible()
    await starBtn.click()

    // Modal opens
    await expect(page.getByRole('heading', { name: 'Save as Favorite' })).toBeVisible({ timeout: 3000 })

    // Input should be focused and empty
    const nameInput = page.locator('#fav-name')
    await expect(nameInput).toBeVisible()

    // Fill in name
    await nameInput.fill(`E2E Fav ${RUN_ID}`)

    // Click Save Favorite
    await page.getByRole('button', { name: 'Save Favorite' }).click()

    // Modal should close
    await expect(page.getByRole('heading', { name: 'Save as Favorite' })).not.toBeVisible({ timeout: 5000 })

    // Favorites section should appear
    await expect(page.getByText('Favorites', { exact: true }).first()).toBeVisible({ timeout: 5000 })
    await expect(page.getByText(`E2E Fav ${RUN_ID}`)).toBeVisible()
  })

  test('16. Favorite card shows device info and Book Again button', async ({ page }) => {
    await loginUI(page, TEST_USER)
    await page.goto(`${BASE}/my-bookings`)
    await expect(page.getByText(`E2E Fav ${RUN_ID}`)).toBeVisible({ timeout: 5000 })

    // Book Again button
    await expect(page.locator('button[title="Book these devices again"]').first()).toBeVisible()

    // Delete button
    await expect(page.locator('button[title="Delete favorite"]').first()).toBeVisible()
  })

  // ─── Book Again (Favorite → Scheduler) ──────────────────────────────────

  test('17. Book Again navigates to scheduler with favorite filter', async ({ page }) => {
    await loginUI(page, TEST_USER)
    await page.goto(`${BASE}/my-bookings`)
    await expect(page.getByText(`E2E Fav ${RUN_ID}`)).toBeVisible({ timeout: 5000 })

    // Click Book Again
    await page.locator('button[title="Book these devices again"]').first().click()

    // Should navigate to scheduler
    await page.waitForURL('**/scheduler', { timeout: 5000 })

    // Should see the yellow favorite filter notice
    await expect(page.getByText(/Showing \d+ favorite device/)).toBeVisible({ timeout: 5000 })
  })

  test('18. Clear favorite filter on scheduler shows all devices', async ({ page }) => {
    await loginUI(page, TEST_USER)
    await page.goto(`${BASE}/my-bookings`)
    await expect(page.getByText(`E2E Fav ${RUN_ID}`)).toBeVisible({ timeout: 5000 })

    // Click Book Again → scheduler
    await page.locator('button[title="Book these devices again"]').first().click()
    await page.waitForURL('**/scheduler', { timeout: 5000 })
    await expect(page.getByText(/Showing \d+ favorite device/)).toBeVisible({ timeout: 5000 })

    // Click "Clear" to remove the filter
    await page.getByText('Clear', { exact: true }).click()

    // Notice should disappear
    await expect(page.getByText(/Showing \d+ favorite device/)).not.toBeVisible({ timeout: 3000 })

    // More devices should now be visible (the "N devices found" count increases)
    await expect(page.getByText(/\d+ devices? found/)).toBeVisible({ timeout: 5000 })
  })

  // ─── Delete Favorite ────────────────────────────────────────────────────

  test('19. Delete favorite removes it from list', async ({ page }) => {
    await loginUI(page, TEST_USER)
    await page.goto(`${BASE}/my-bookings`)
    await expect(page.getByText(`E2E Fav ${RUN_ID}`)).toBeVisible({ timeout: 5000 })

    // Accept the confirm dialog
    page.on('dialog', d => d.accept())

    // Click delete button
    await page.locator('button[title="Delete favorite"]').first().click()

    // Favorite should be removed
    await expect(page.getByText(`E2E Fav ${RUN_ID}`)).not.toBeVisible({ timeout: 5000 })
  })

  // ─── API-level tests ───────────────────────────────────────────────────

  test('20. Favorites API — create, list, delete roundtrip', async () => {
    // Create
    const createRes = await apiPost('/api/bookings/favorites', {
      name: 'API roundtrip favorite',
      device_ids: [device1Id, device2Id],
    }, userCookie)
    expect(createRes.status).toBe(201)
    expect(createRes.data.name).toBe('API roundtrip favorite')
    expect(createRes.data.devices.length).toBe(2)

    // List
    const listRes = await apiGet('/api/bookings/favorites', userCookie)
    expect(listRes.status).toBe(200)
    expect(listRes.data.length).toBe(1)

    // Delete
    const delRes = await apiDelete(`/api/bookings/favorites/${createRes.data.id}`, userCookie)
    expect(delRes.status).toBe(200)

    // Verify empty
    const listRes2 = await apiGet('/api/bookings/favorites', userCookie)
    expect(listRes2.data.length).toBe(0)
  })

  test('21. Favorites API — invalid device IDs rejected', async () => {
    const res = await apiPost('/api/bookings/favorites', {
      name: 'Bad Favorite',
      device_ids: [999999],
    }, userCookie)
    expect(res.status).toBe(404)
  })

  // ─── Auth guard ─────────────────────────────────────────────────────────

  test('22. Unauthenticated access to /my-bookings redirects to login', async ({ page }) => {
    await page.context().clearCookies()
    await page.goto(`${BASE}/my-bookings`)
    await page.waitForURL('**/login', { timeout: 5000 })
    // Login page should be visible (sign-in form)
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible({ timeout: 5000 })
  })
})
