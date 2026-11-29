import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ToastProvider } from '@/components/Toast'
import { AuthProvider } from '@/features/auth/AuthContext'
import { ORG_STORAGE_KEY, TOKEN_STORAGE_KEY } from '@/features/auth/session'
import { AppRouter } from '@/routes/AppRouter'

const ME = {
  id: 'user-owner',
  phone: '9000000001',
  full_name: 'Demo Owner',
  memberships: [{ org_id: 'org-1', organization_name: 'Demo PGs', role: 'owner', assigned_property_ids: [] }],
}
const now = new Date()
const yesterday = new Date(now)
yesterday.setDate(now.getDate() - 1)
const ACTIVITY = [
  { id: 3, at: now.toISOString(), actor_id: 'u', actor_name: 'Ravi', entity_type: 'payments', entity_id: null, action: 'insert', property_id: null, summary: 'Ravi logged ₹6,000 cash from Arjun' },
  { id: 2, at: now.toISOString(), actor_id: 'u', actor_name: 'Ravi', entity_type: 'complaints', entity_id: null, action: 'insert', property_id: null, summary: 'Ravi logged a complaint: Wi-Fi down' },
  { id: 1, at: yesterday.toISOString(), actor_id: null, actor_name: null, entity_type: 'onboarding_requests', entity_id: null, action: 'insert', property_id: null, summary: 'Arun Rao submitted a check-in request' },
]
const HOME = {
  role: 'owner',
  beds: { total: 14, vacant: 13, reserved: 0, occupied: 1, on_notice: 0 },
  pending_checkins: 2, dues_count: 1, dues_paise: 53300, overdue_count: 0, overdue_paise: 0, open_complaints: 0,
  moving_out_soon: 0, pending_discounts: 0, cash_in_hand_paise: 0, setup: null,
}

function json(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

function renderAt(path: string) {
  window.localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt')
  window.localStorage.setItem('pgcrm_me', JSON.stringify(ME))
  window.localStorage.setItem(ORG_STORAGE_KEY, 'org-1')
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = new URL((input as Request).url)
    if (url.pathname === '/api/v1/activity') return json(ACTIVITY.slice(0, Number(url.searchParams.get('limit') ?? 50)))
    if (url.pathname === '/api/v1/home') return json(HOME)
    if (url.pathname.endsWith('/properties')) return json([{ id: 'prop-1', name: 'Sunrise HSR', is_active: true }])
    if (url.pathname === '/api/v1/bed-board') return json({ properties: [] })
    return json([])
  })
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <AuthProvider>
            <AppRouter />
          </AuthProvider>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('Activity screen and home tiles', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  test('home shows icon tiles with today’s figures and one latest-activity line that opens Activity', async () => {
    renderAt('/owner')
    const tiles = await screen.findByRole('navigation', { name: 'Go to' })
    expect(await within(tiles).findByRole('link', { name: /Bed board\s*13 free/ })).toHaveAttribute('href', '/owner/beds')
    expect(within(tiles).getByRole('link', { name: /Check-ins\s*2 waiting/ })).toBeInTheDocument()
    expect(within(tiles).getByRole('link', { name: /Activity/ })).toHaveAttribute('href', '/owner/activity')

    // Only the latest change on home, not the whole feed.
    const latest = await screen.findByRole('link', { name: /Ravi logged ₹6,000 cash from Arjun/ })
    expect(screen.queryByText('Arun Rao submitted a check-in request')).not.toBeInTheDocument()
    fireEvent.click(latest)
    expect(await screen.findByRole('heading', { name: 'Activity' })).toBeInTheDocument()
  })

  test('Activity groups changes by day and filters by kind', async () => {
    renderAt('/owner/activity')
    const today = await screen.findByRole('region', { name: 'Today' })
    expect(within(today).getByText('Ravi logged ₹6,000 cash from Arjun')).toBeInTheDocument()
    expect(within(today).getByText('Ravi logged a complaint: Wi-Fi down')).toBeInTheDocument()
    const prev = screen.getByRole('region', { name: 'Yesterday' })
    expect(within(prev).getByText('Arun Rao submitted a check-in request')).toBeInTheDocument()
    expect(within(prev).getByText(/Resident \(QR form\)/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Money' }))
    expect(screen.getByText('Ravi logged ₹6,000 cash from Arjun')).toBeInTheDocument()
    expect(screen.queryByText('Ravi logged a complaint: Wi-Fi down')).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Yesterday' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Staff' }))
    expect(screen.getByText('Nothing of this kind yet.')).toBeInTheDocument()
  })
})
