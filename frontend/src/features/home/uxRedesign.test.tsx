import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ToastProvider } from '@/components/Toast'
import { AuthProvider } from '@/features/auth/AuthContext'
import { ORG_STORAGE_KEY, TOKEN_STORAGE_KEY } from '@/features/auth/session'
import { AppRouter } from '@/routes/AppRouter'
import { SetupChecklist } from './SetupChecklist'

const CARETAKER = {
  id: 'u-ct', phone: '9000000002', full_name: 'Ravi Kumar',
  memberships: [{ org_id: 'org-1', organization_name: 'Demo PGs', role: 'caretaker', assigned_property_ids: ['p1'] }],
}
const DUES = [
  { resident_id: 'r-a', full_name: 'Arjun Menon', phone: '9', bed_label: '102-A', outstanding_paise: 1075000, oldest_due_date: '2026-10-05', days_overdue: 40, whatsapp_url: 'https://wa.me/919?text=x' },
  { resident_id: 'r-b', full_name: 'Priya Nair', phone: '8', bed_label: '102-B', outstanding_paise: 500000, oldest_due_date: '2026-12-05', days_overdue: 0, whatsapp_url: 'https://wa.me/918?text=y' },
]
const RESIDENTS = [
  { id: 'r-a', full_name: 'Arjun Menon', phone: '9876543210', property_id: 'p1', property_name: 'Sunrise HSR', stay_id: 's-a', stay_status: 'active', stay_type: 'monthly', room_label: '102', bed_label: '102-A', rent_paise: 600000, check_in_date: '2026-01-10', expected_vacate_date: null, outstanding_paise: 1075000 },
  { id: 'r-b', full_name: 'Priya Nair', phone: '9123456780', property_id: 'p1', property_name: 'Sunrise HSR', stay_id: 's-b', stay_status: 'active', stay_type: 'monthly', room_label: '102', bed_label: '102-B', rent_paise: 600000, check_in_date: '2026-02-01', expected_vacate_date: null, outstanding_paise: 500000 },
  { id: 'r-c', full_name: 'Kavya Hegde', phone: '9000011111', property_id: 'p1', property_name: 'Sunrise HSR', stay_id: 's-c', stay_status: 'active', stay_type: 'monthly', room_label: '201', bed_label: '201-A', rent_paise: 700000, check_in_date: '2026-03-01', expected_vacate_date: null, outstanding_paise: 0 },
]

function json(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

function renderAt(entry: string) {
  window.localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt')
  window.localStorage.setItem('pgcrm_me', JSON.stringify(CARETAKER))
  window.localStorage.setItem(ORG_STORAGE_KEY, 'org-1')
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const path = new URL((input as Request).url).pathname
    if (path.endsWith('/properties')) return json([{ id: 'p1', name: 'Sunrise HSR', is_active: true }])
    if (path.endsWith('/api/v1/dues')) return json(DUES)
    if (path.endsWith('/api/v1/residents')) return json(RESIDENTS)
    if (path.endsWith('/ledger')) return json({ resident_id: 'r-c', full_name: 'Kavya Hegde', balance_paise: 0, entries: [] })
    return json([])
  })
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter initialEntries={[entry]}>
          <AuthProvider>
            <AppRouter />
          </AuthProvider>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('UX redesign', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  test('caretaker tab bar is Home · People · Dues · More', () => {
    renderAt('/caretaker/payments')
    const nav = screen.getByRole('navigation', { name: 'Caretaker navigation' })
    expect(within(nav).getAllByRole('link').map((l) => l.textContent)).toEqual(['Home', 'People', 'Dues', 'More'])
  })

  test('+ Log payment opens "Who is paying?" directly, owed first; picking someone opens the payment sheet', async () => {
    renderAt('/caretaker/payments?collect=1')
    const picker = await screen.findByRole('dialog', { name: 'Who is paying?' })
    const list = await within(picker).findByRole('list', { name: 'Residents' })
    const names = within(list).getAllByRole('button').map((b) => b.textContent ?? '')
    expect(names[0]).toContain('Arjun Menon')
    expect(names[2]).toContain('Kavya Hegde')

    fireEvent.change(within(picker).getByLabelText('Find the resident who is paying'), { target: { value: '201' } })
    const only = within(list).getAllByRole('button')
    expect(only).toHaveLength(1)
    fireEvent.click(only[0])

    expect(screen.queryByRole('dialog', { name: 'Who is paying?' })).not.toBeInTheDocument()
    const sheet = await screen.findByRole('dialog', { name: 'Log payment' })
    expect(within(sheet).getByText('Kavya Hegde')).toBeInTheDocument()
  })

  test('dues open pre-filtered to overdue from a home-screen link', async () => {
    renderAt('/caretaker/payments?filter=overdue')
    const card = await screen.findByRole('region', { name: 'Dues' }).catch(() => screen.getByLabelText('Dues'))
    expect(await within(card).findByText('Arjun Menon')).toBeInTheDocument()
    expect(within(card).queryByText('Priya Nair')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Everyone 2/ }))
    expect(await within(card).findByText('Priya Nair')).toBeInTheDocument()
  })

  test("caretaker's Expenses page never asks for the owner-only staff list (no 'no access' message)", async () => {
    renderAt('/caretaker/expenses')
    expect(await screen.findByRole('heading', { name: 'Expenses' })).toBeInTheDocument()
    await new Promise((r) => setTimeout(r, 300))
    const calls = vi.mocked(globalThis.fetch).mock.calls.map(([input]) => new URL((input as Request).url).pathname)
    expect(calls).toContain('/api/v1/expenses')
    expect(calls).not.toContain('/api/v1/staff')
    expect(screen.queryByText("You don't have access to this")).not.toBeInTheDocument()
  })

  test('setup checklist shows progress, points at the next step, and hides once required steps are done', () => {
    const steps = [
      { key: 'property' as const, label: 'Add your first building', done: true, optional: false },
      { key: 'rooms' as const, label: 'Add rooms and beds', done: false, optional: false },
      { key: 'upi' as const, label: 'Connect your UPI QR', done: false, optional: false },
      { key: 'resident' as const, label: 'Check in your first resident', done: false, optional: false },
      { key: 'caretaker' as const, label: 'Add a caretaker', done: false, optional: true },
    ]
    const { rerender } = render(
      <MemoryRouter>
        <SetupChecklist steps={steps} firstPropertyId="p1" />
      </MemoryRouter>,
    )
    expect(screen.getByText('1 of 4 done')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add rooms and beds' })).toHaveAttribute('href', '/owner/properties/p1/rooms')
    expect(screen.getByRole('link', { name: 'Add your first building (done)' })).toBeInTheDocument()

    rerender(
      <MemoryRouter>
        <SetupChecklist steps={steps.map((s) => ({ ...s, done: !s.optional }))} firstPropertyId="p1" />
      </MemoryRouter>,
    )
    expect(screen.queryByLabelText('Get set up')).not.toBeInTheDocument()
  })
})
