import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ToastProvider } from '@/components/Toast'
import { AuthProvider } from '@/features/auth/AuthContext'
import { ORG_STORAGE_KEY, TOKEN_STORAGE_KEY } from '@/features/auth/session'
import { AppRouter } from '@/routes/AppRouter'

function me(role: 'owner' | 'caretaker') {
  return {
    id: `user-${role}`,
    phone: '9000000001',
    full_name: 'Demo',
    memberships: [{ org_id: 'org-1', organization_name: 'Demo PGs', role, assigned_property_ids: [] }],
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

const DUES = [
  {
    resident_id: 'res-1',
    full_name: 'Asha Rao',
    phone: '9111111111',
    bed_label: 'A-101',
    outstanding_paise: 1250050,
    oldest_due_date: '2026-11-05',
    days_overdue: 12,
    whatsapp_url: 'https://wa.me/919111111111?text=api-text-asha',
  },
  {
    resident_id: 'res-2',
    full_name: 'Bala Kumar',
    phone: '9222222222',
    bed_label: 'B-204',
    outstanding_paise: 800000,
    oldest_due_date: '2026-12-05',
    days_overdue: 0,
    whatsapp_url: 'https://wa.me/919222222222?text=api-text-bala',
  },
]

const LEDGER = {
  resident_id: 'res-1',
  full_name: 'Asha Rao',
  outstanding_paise: 600000,
  whatsapp_url: 'https://wa.me/919111111111?text=api-ledger-asha',
  late_fees: [] as { invoice_id: string; invoice_no: string; days_late: number; fee_paise: number }[],
  entries: [
    {
      entry_date: '2026-10-05',
      type: 'invoice',
      id: 'inv-1',
      reference: 'INV-0001',
      description: 'Rent for Oct 2026',
      amount_paise: 800000,
      voided: false,
      balance_paise: 800000,
    },
    {
      entry_date: '2026-10-07',
      type: 'payment',
      id: 'pay-1',
      reference: 'UPI 123456789012',
      description: 'Payment',
      amount_paise: -200000,
      voided: false,
      balance_paise: 600000,
    },
    {
      entry_date: '2026-10-08',
      type: 'payment',
      id: 'pay-2',
      reference: 'Cash',
      description: 'Payment',
      amount_paise: -50000,
      voided: true,
      balance_paise: 600000,
    },
  ],
}

interface State {
  dues: unknown[]
  generated: { body: unknown }[]
  generateResponse: { status: number; body: unknown }
}

function mockApi(state: State) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const req = input as Request
    const url = req.url
    if (url.includes('/cancel-late-fee') && req.method === 'POST') {
      state.generated.push({ body: await req.clone().json() })
      return jsonResponse({ id: 'inv-1' })
    }
    if (url.includes('/invoices/generate-due') && req.method === 'POST') {
      state.generated.push({ body: await req.clone().json() })
      return jsonResponse(state.generateResponse.body, state.generateResponse.status)
    }
    if (url.includes('/ledger')) return jsonResponse(LEDGER)
    if (url.includes('/dues')) return jsonResponse(state.dues)
    if (url.includes('/properties')) return jsonResponse([])
    return jsonResponse({})
  })
}

function renderAt(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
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

function signIn(role: 'owner' | 'caretaker') {
  window.localStorage.clear()
  window.localStorage.setItem(TOKEN_STORAGE_KEY, `${role}-jwt`)
  window.localStorage.setItem('pgcrm_me', JSON.stringify(me(role)))
  window.localStorage.setItem(ORG_STORAGE_KEY, 'org-1')
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('Dues list', () => {
  beforeEach(() => signIn('caretaker'))

  test('[FE-30/AC1] dues keep the API order and show its amounts and overdue text exactly', async () => {
    mockApi({ dues: DUES, generated: [], generateResponse: { status: 200, body: {} } })
    renderAt('/caretaker/payments')

    const rows = await screen.findAllByTestId('due-row')
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText('Asha Rao')).toBeInTheDocument()
    expect(within(rows[0]).getByText('A-101')).toBeInTheDocument()
    expect(within(rows[0]).getByText('₹12,500.50')).toBeInTheDocument()
    expect(within(rows[0]).getByTestId('due-status').textContent).toBe('12 days overdue')
    expect(within(rows[1]).getByText('Bala Kumar')).toBeInTheDocument()
    expect(within(rows[1]).getByText('₹8,000')).toBeInTheDocument()
    expect(within(rows[1]).getByTestId('due-status').textContent).toBe('due by 05 Dec 2026')
    expect(screen.queryByRole('button', { name: /generate/i })).not.toBeInTheDocument()
  })
})

describe('Bills from the date', () => {
  beforeEach(() => signIn('owner'))

  test('there is no Generate button: bills for this month exist once anyone opens the money screen', async () => {
    const state: State = { dues: DUES, generated: [], generateResponse: { status: 200, body: {} } }
    mockApi(state)
    renderAt('/owner/money')

    expect(await screen.findByText('Asha Rao')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Generate/ })).not.toBeInTheDocument()
    expect(state.generated).toHaveLength(0)
  })
})

describe('Resident ledger', () => {
  beforeEach(() => signIn('owner'))

  test('[FE-30/AC2] ledger shows the API running balance and strikes void rows', async () => {
    mockApi({ dues: [], generated: [], generateResponse: { status: 200, body: {} } })
    renderAt('/owner/residents/res-1/ledger')

    const rows = await screen.findAllByTestId('ledger-row')
    expect(rows).toHaveLength(3)
    expect(within(rows[0]).getByTestId('ledger-balance').textContent).toBe('Balance ₹8,000')
    expect(within(rows[1]).getByTestId('ledger-balance').textContent).toBe('Balance ₹6,000')
    expect(within(rows[1]).getByText('UPI 123456789012')).toBeInTheDocument()
    expect(rows[1].dataset.voided).toBe('false')
    expect(rows[2].dataset.voided).toBe('true')
    expect(within(rows[2]).getByText('Cash').className).toContain('line-through')
    expect(within(rows[2]).getByText('Void')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Payment', { selector: 'span.inline-flex' })).toBeInTheDocument()
  })

  test('a late fee shows on its own line and only the owner can cancel it', async () => {
    LEDGER.late_fees = [{ invoice_id: 'inv-1', invoice_no: 'INV-0001', days_late: 3, fee_paise: 30000 }]
    try {
      const state: State = { dues: [], generated: [], generateResponse: { status: 200, body: {} } }
      mockApi(state)
      renderAt('/owner/residents/res-1/ledger')

      const row = await screen.findByTestId('late-fee-row')
      expect(row).toHaveTextContent('Late fee, 3 days')
      expect(row).toHaveTextContent('₹300')
      fireEvent.click(within(row).getByRole('button', { name: 'Cancel late fee' }))
      await waitFor(() => expect(state.generated).toEqual([{ body: { reason: 'Cancelled by the owner' } }]))

      cleanup()
      signIn('caretaker')
      mockApi(state)
      renderAt('/caretaker/residents/res-1/ledger')
      const ctRow = await screen.findByTestId('late-fee-row')
      expect(within(ctRow).queryByRole('button', { name: 'Cancel late fee' })).not.toBeInTheDocument()
    } finally {
      LEDGER.late_fees = []
    }
  })
})

describe('Rent reminders', () => {
  beforeEach(() => signIn('caretaker'))

  test('[FE-33/AC1] Send reminder opens the API whatsapp_url in a new tab', async () => {
    mockApi({ dues: DUES, generated: [], generateResponse: { status: 200, body: {} } })
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    renderAt('/caretaker/payments')

    fireEvent.click(await screen.findByRole('button', { name: 'Send reminder to Asha Rao' }))
    expect(open).toHaveBeenCalledTimes(1)
    expect(open).toHaveBeenCalledWith('https://wa.me/919111111111?text=api-text-asha', '_blank', 'noopener,noreferrer')
    expect(screen.getByRole('button', { name: 'Remind again Asha Rao' })).toHaveTextContent('Reminded')
  })

  test('[FE-33/AC2] Remind all overdue lists overdue residents and marks each as sent', async () => {
    mockApi({ dues: DUES, generated: [], generateResponse: { status: 200, body: {} } })
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    renderAt('/caretaker/payments')

    fireEvent.click(await screen.findByRole('button', { name: 'Remind all overdue' }))
    const dialog = await screen.findByRole('dialog')
    const rows = within(dialog).getAllByTestId('remind-row')
    expect(rows).toHaveLength(1)
    expect(within(rows[0]).getByText('Asha Rao')).toBeInTheDocument()
    expect(rows[0].dataset.sent).toBe('false')

    fireEvent.click(within(rows[0]).getByRole('button', { name: 'Send reminder to Asha Rao' }))
    expect(open).toHaveBeenCalledWith('https://wa.me/919111111111?text=api-text-asha', '_blank', 'noopener,noreferrer')
    expect(rows[0].dataset.sent).toBe('true')
    expect(within(rows[0]).getByRole('button')).toHaveTextContent('Sent')
    expect(within(dialog).getByText(/1 of 1 sent/)).toBeInTheDocument()
  })

  test('a resident reminded earlier today shows as reminded after reload', async () => {
    mockApi({ dues: DUES, generated: [], generateResponse: { status: 200, body: {} } })
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
    window.localStorage.setItem('pgcrm_reminded:org-1:res-1', today)
    renderAt('/caretaker/payments')

    expect(await screen.findByRole('button', { name: 'Remind again Asha Rao' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send reminder to Bala Kumar' })).toBeInTheDocument()
  })
})

describe('Reminder on resident detail', () => {
  beforeEach(() => signIn('caretaker'))

  function mockResident(ledger: unknown) {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = (input as Request).url
      if (url.includes('/ledger')) return jsonResponse(ledger)
      if (url.includes('/residents/res-1'))
        return jsonResponse({
          id: 'res-1',
          full_name: 'Asha Rao',
          phone: '9111111111',
          property_id: 'prop-1',
          current_stay: null,
          past_stays: [],
        })
      return jsonResponse({})
    })
  }

  test('[FE-33/AC1] Send reminder on resident detail opens the ledger whatsapp_url and then shows Reminded today', async () => {
    mockResident(LEDGER)
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    renderAt('/caretaker/residents/res-1')

    fireEvent.click(await screen.findByRole('button', { name: 'Send reminder' }))
    expect(open).toHaveBeenCalledWith(
      'https://wa.me/919111111111?text=api-ledger-asha',
      '_blank',
      'noopener,noreferrer',
    )
    expect(screen.getByRole('button', { name: 'Reminded today' })).toBeInTheDocument()
  })

  test('the reminder button is hidden when the resident owes nothing', async () => {
    mockResident({ ...LEDGER, outstanding_paise: 0, whatsapp_url: null })
    renderAt('/caretaker/residents/res-1')

    await screen.findByText('Asha Rao', { selector: 'h1' })
    await waitFor(() => expect(screen.queryByRole('button', { name: /reminder|reminded/i })).not.toBeInTheDocument())
  })
})
