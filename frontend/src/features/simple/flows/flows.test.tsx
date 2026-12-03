import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ToastProvider } from '@/components/Toast'
import { AuthProvider } from '@/features/auth/AuthContext'
import { ME_STORAGE_KEY, ORG_STORAGE_KEY, TOKEN_STORAGE_KEY, type Me } from '@/features/auth/session'
import { AppRouter } from '@/routes/AppRouter'
import { resetSimpleModeForTest, setSimpleModePref } from '../simpleMode'

// jsdom has no canvas: the QR picture is drawn as a stand-in image.
vi.mock('qrcode', () => ({ default: { toDataURL: vi.fn().mockResolvedValue('data:image/png;base64,QR') } }))

const OWNER_ME: Me = {
  id: 'user-owner',
  phone: '9000000001',
  full_name: 'Meera Nair',
  memberships: [{ org_id: 'org-1', organization_name: 'Demo PGs', role: 'owner', assigned_property_ids: [] }],
}

const CARETAKER_ME: Me = {
  id: 'user-ct',
  phone: '9000000002',
  full_name: 'Ravi Kumar',
  memberships: [{ org_id: 'org-1', organization_name: 'Demo PGs', role: 'caretaker', assigned_property_ids: ['prop-1'] }],
}

async function reqInfo(input: RequestInfo | URL, init?: RequestInit) {
  if (input instanceof Request) {
    const text = await input.clone().text().catch(() => '')
    return {
      url: input.url,
      method: input.method.toUpperCase(),
      headers: input.headers,
      body: text,
    }
  }
  return {
    url: String(input),
    method: (init?.method ?? 'GET').toUpperCase(),
    headers: new Headers(init?.headers),
    body: typeof init?.body === 'string' ? init.body : '',
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function isoDaysFromToday(offsetDays: number): string {
  const istNow = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
  const [y, m, d] = istNow.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + offsetDays)).toISOString().slice(0, 10)
}

function renderRoute(me: Me, path: string) {
  localStorage.setItem(TOKEN_STORAGE_KEY, 'tok')
  localStorage.setItem(ORG_STORAGE_KEY, 'org-1')
  localStorage.setItem(ME_STORAGE_KEY, JSON.stringify(me))
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <ToastProvider>
          <AuthProvider>
            <AppRouter />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('SM-06 to SM-10 Simple Mode flows', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSimpleModeForTest()
    setSimpleModePref('mode', 'on')
    setSimpleModePref('lang', 'en')
    setSimpleModePref('tapMode', 'confident')
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  test('[SM-06/AC1,AC2] Empty beds shows rooms as coloured squares and Leaving shows days left', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url } = await reqInfo(input, init)
        if (url.includes('/api/v1/properties')) {
          return jsonResponse([{ id: 'prop-1', name: 'Main PG' }])
        }
        if (url.includes('/api/v1/bed-board')) {
          return Promise.resolve(
            jsonResponse({
              properties: [
                {
                  id: 'prop-1',
                  rooms: [
                    {
                      id: 'r-101',
                      label: '101',
                      beds: [{ id: 'b-1', label: '1', status: 'vacant', is_active: true, stay: null }],
                    },
                    {
                      id: 'r-102',
                      label: '102',
                      beds: [
                        {
                          id: 'b-2',
                          label: '1',
                          status: 'on_notice',
                          is_active: true,
                          stay: { expected_vacate_date: isoDaysFromToday(4), resident_name: 'Kiran' },
                        },
                      ],
                    },
                  ],
                },
              ],
            }),
          )
        }
        return Promise.resolve(jsonResponse([]))
      }),
    )

    renderRoute(CARETAKER_ME, '/caretaker/s/beds')
    await waitFor(() => expect(screen.getByTestId('room-square-101')).toBeInTheDocument())
    expect(screen.getByTestId('room-square-102')).toBeInTheDocument()

    cleanup()
    renderRoute(CARETAKER_ME, '/caretaker/s/leaving')
    await waitFor(() => expect(screen.getByTestId('leaving-days-left')).toHaveTextContent('4'))
  })

  test('[SM-06] Bed board: a room shows who sleeps in each bed or its rent; tapping a person opens their tenant card and history', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url } = await reqInfo(input, init)
        if (url.includes('/api/v1/properties')) return jsonResponse([{ id: 'prop-1', name: 'Main PG' }])
        if (url.includes('/api/v1/bed-board')) {
          return jsonResponse({
            properties: [
              {
                id: 'prop-1',
                rooms: [
                  {
                    id: 'r-201',
                    label: '201',
                    beds: [
                      { id: 'b-1', label: 'A', status: 'vacant', is_active: true, base_rent_paise: 900000, stay: null },
                      {
                        id: 'b-2',
                        label: 'B',
                        status: 'occupied',
                        is_active: true,
                        base_rent_paise: 900000,
                        stay: { status: 'active', resident: { id: 'res-9', full_name: 'Meera Nair' } },
                      },
                    ],
                  },
                ],
              },
            ],
          })
        }
        if (url.includes('/api/v1/residents/res-9/ledger')) {
          return jsonResponse({
            resident_id: 'res-9',
            full_name: 'Meera Nair',
            outstanding_paise: 1800000,
            late_fees: [],
            whatsapp_url: 'https://wa.me/919000000009',
            pay_to: null,
            entries: [
              { id: 'e-1', entry_date: '2026-11-05', type: 'invoice', reference: 'INV-1', description: 'Rent', amount_paise: 900000, voided: false, balance_paise: 900000 },
              { id: 'e-2', entry_date: '2026-12-05', type: 'invoice', reference: 'INV-2', description: 'Rent', amount_paise: 900000, voided: false, balance_paise: 1800000 },
            ],
          })
        }
        if (url.includes('/api/v1/residents/res-9')) {
          return jsonResponse({
            id: 'res-9',
            full_name: 'Meera Nair',
            phone: '9000000009',
            selfie_url: null,
            current_stay: { room_label: '201', bed_label: 'B', status: 'active', expected_vacate_date: null },
            past_stays: [],
          })
        }
        if (url.includes('/api/v1/dues')) {
          return jsonResponse([{ resident_id: 'res-9', unpaid_months: 2, outstanding_paise: 1800000 }])
        }
        return jsonResponse([])
      }),
    )

    renderRoute(CARETAKER_ME, '/caretaker/s/beds')
    await waitFor(() => expect(screen.getByTestId('room-square-201')).toBeInTheDocument())
    expect(screen.getByTestId('room-dot-b-1')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('room-square-201'))
    expect(screen.getByTestId('empty-bed-detail-b-1')).toHaveTextContent('9,000') // empty: its rent
    expect(screen.getByTestId('empty-bed-detail-b-2')).toHaveTextContent('Meera') // taken: who sleeps there
    fireEvent.click(screen.getByTestId('empty-bed-detail-b-2'))

    await waitFor(() => expect(screen.getByTestId('tenant-name')).toHaveTextContent('Meera Nair'))
    await waitFor(() => expect(screen.getByTestId('tenant-money')).toHaveTextContent('18,000'))
    await waitFor(() => expect(screen.getByTestId('tenant-months')).toHaveTextContent('2'))
    expect(screen.getByTestId('tenant-call')).toHaveAttribute('href', 'tel:9000000009')
    expect(screen.getByTestId('tenant-whatsapp')).toHaveAttribute('href', 'https://wa.me/919000000009')
    expect(screen.getByTestId('tenant-collect')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('tenant-history-btn'))
    expect(screen.getByTestId('tenant-entry-e-1')).toHaveTextContent('9,000')
    expect(screen.getByTestId('tenant-entry-e-2')).toBeInTheDocument()
  })

  test('[SM-06] Tenant card for the owner: no Collect, and all paid says so', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url } = await reqInfo(input, init)
        if (url.includes('/ledger')) {
          return jsonResponse({ resident_id: 'res-9', full_name: 'Meera Nair', outstanding_paise: 0, late_fees: [], whatsapp_url: null, pay_to: null, entries: [] })
        }
        if (url.includes('/api/v1/residents/res-9')) {
          return jsonResponse({ id: 'res-9', full_name: 'Meera Nair', phone: '9000000009', selfie_url: null, current_stay: null, past_stays: [] })
        }
        return jsonResponse([])
      }),
    )
    renderRoute(OWNER_ME, '/owner/s/tenant/res-9')
    await waitFor(() => expect(screen.getByTestId('tenant-money')).toHaveTextContent('All paid'))
    expect(screen.queryByTestId('tenant-collect')).not.toBeInTheDocument()
    expect(screen.queryByTestId('tenant-whatsapp')).not.toBeInTheDocument()
  })

  test('[SM-07/AC1] Rent not paid lists everyone with the total and months unpaid; a person shows amount, days late, WhatsApp and call', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url } = await reqInfo(input, init)
        if (url.includes('/api/v1/dues')) {
          return Promise.resolve(
            jsonResponse([
              {
                resident_id: 'res-1',
                full_name: 'Arun',
                bed_label: '101-1',
                outstanding_paise: 850000,
                days_overdue: 5,
                unpaid_months: 2,
                whatsapp_url: 'https://wa.me/919876543210',
                phone: '9876543210',
              },
              {
                resident_id: 'res-2',
                full_name: 'Kiran',
                bed_label: '102-1',
                outstanding_paise: 400000,
                days_overdue: 0,
                unpaid_months: 1,
                whatsapp_url: 'https://wa.me/919876543211',
                phone: '9876543211',
              },
            ]),
          )
        }
        return Promise.resolve(jsonResponse([]))
      }),
    )

    renderRoute(CARETAKER_ME, '/caretaker/s/due')
    await waitFor(() => expect(screen.getByTestId('due-total')).toHaveTextContent('12,500'))
    expect(screen.getByTestId('due-total')).toHaveTextContent('2')
    expect(screen.getByTestId('due-months-res-1')).toHaveTextContent('2')
    expect(screen.queryByTestId('due-months-res-2')).not.toBeInTheDocument() // one month: no badge
    fireEvent.click(screen.getByTestId('due-person-res-1'))
    await waitFor(() => expect(screen.getByTestId('due-bed-label')).toHaveTextContent('101-1'))
    expect(screen.getByTestId('due-days-late')).toHaveTextContent('5')
    expect(screen.getByTestId('due-whatsapp')).toHaveAttribute('href', 'https://wa.me/919876543210')
    expect(screen.getByTestId('due-call')).toHaveAttribute('href', 'tel:9876543210')
  })

  test('[SM-08/AC1,AC2,AC3] Collect rent: pick the person, the fixed amount is shown (nothing typed), cash posts once with Idempotency-Key; UPI shows the building QR, nothing typed', async () => {
    let postHeaders: Headers = new Headers()
    let postBody: Record<string, unknown> | null = null
    let postCount = 0
    let payTo: Record<string, unknown> = {
      upi_uri: 'upi://pay?pa=sunrise@okaxis&am=8700.00&tn=Rent&cu=INR',
      upi_id: 'sunrise@ybl',
      payee_name: 'Sunrise PG',
    }
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, headers, body } = await reqInfo(input, init)
        if (url.includes('/api/v1/dues')) {
          return jsonResponse([
            {
              resident_id: 'res-1',
              full_name: 'Arun',
              bed_label: '101-1',
              outstanding_paise: 870000,
              late_fee_paise: 20000,
              days_overdue: 4,
              pay_to: payTo,
            },
          ])
        }
        if (url.includes('/api/v1/payments') && method === 'POST') {
          postCount += 1
          postHeaders = headers
          postBody = JSON.parse(body)
          return jsonResponse({ id: 'pay-1', whatsapp_url: 'https://wa.me/919000000001' })
        }
        return jsonResponse([])
      }),
    )

    renderRoute(CARETAKER_ME, '/caretaker/s/collect')
    await waitFor(() => expect(screen.getByTestId('collect-person-res-1')).toBeInTheDocument())
    expect(screen.getByTestId('collect-person-res-1')).toHaveTextContent('Arun')
    expect(screen.getByTestId('collect-person-res-1')).toHaveTextContent('8,700')
    fireEvent.click(screen.getByTestId('collect-person-res-1'))

    // The amount is fixed: what they owe, late fee shown on its own line. No number pad for money.
    await waitFor(() => expect(screen.getByTestId('collect-how-step')).toBeInTheDocument())
    expect(screen.getByTestId('collect-late-fee')).toHaveTextContent('200')
    expect(screen.queryByTestId('collect-amount-next')).not.toBeInTheDocument()

    // UPI: this phone shows the building's QR for the amount and its UPI ID; the caretaker types nothing
    fireEvent.click(screen.getByTestId('collect-method-upi'))
    await waitFor(() => expect(screen.getByTestId('collect-qr')).toBeInTheDocument())
    expect(screen.getByTestId('collect-upi-id')).toHaveTextContent('sunrise@ybl')
    expect(screen.queryByTestId('utr-pad-1')).not.toBeInTheDocument()
    vi.useFakeTimers()
    fireEvent.pointerDown(screen.getByTestId('collect-qr-confirm'))
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    vi.useRealTimers()
    await waitFor(() => expect(postCount).toBe(1))
    expect(postBody).toMatchObject({ resident_id: 'res-1', amount_paise: 870000, method: 'upi', utr_number: null })
    cleanup()

    // A building without a UPI QR: cash only, and the caretaker is told the owner must add it
    payTo = { upi_uri: null, upi_id: null, payee_name: null }
    renderRoute(CARETAKER_ME, '/caretaker/s/collect?resident=res-1')
    await waitFor(() => expect(screen.getByTestId('collect-no-upi')).toBeInTheDocument())
    expect(screen.queryByTestId('collect-method-upi')).not.toBeInTheDocument()
    cleanup()
    postCount = 0

    // From "Rent not paid", the Collect button opens straight on that person
    renderRoute(CARETAKER_ME, '/caretaker/s/collect?resident=res-1')
    await waitFor(() => expect(screen.getByTestId('collect-method-cash')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('collect-method-cash'))
    expect(screen.getByTestId('collect-paid-label')).toHaveTextContent('8,700 paid')

    vi.useFakeTimers()
    const holdBtn = screen.getByTestId('collect-cash-confirm')
    fireEvent.pointerDown(holdBtn)
    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(screen.getByTestId('cancel-countdown-value')).toBeInTheDocument()
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    vi.useRealTimers()

    await waitFor(() => expect(postCount).toBe(1))
    expect(postBody).toMatchObject({ resident_id: 'res-1', amount_paise: 870000, method: 'cash' })
    expect(postHeaders?.get('Idempotency-Key')).toBeTruthy()
    await waitFor(() => expect(screen.getByTestId('simple-whatsapp-link')).toBeInTheDocument())
  })

  test('[SM-09/AC1,AC2] Complaint creates with category and room; Expense requires bill photo and creates has_bill', async () => {
    let complaintBody: Record<string, unknown> | null = null
    let expenseBody: Record<string, unknown> | null = null

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        if (url.includes('/api/v1/properties')) {
          return jsonResponse([{ id: 'prop-1', name: 'Main PG' }])
        }
        if (url.includes('/api/v1/bed-board')) {
          return jsonResponse({
            properties: [{ id: 'prop-1', rooms: [{ id: 'r-101', label: '101', beds: [] }] }],
          })
        }
        if (url.includes('/api/v1/complaints') && method === 'POST') {
          complaintBody = JSON.parse(body)
          return jsonResponse({ id: 'cmp-1' })
        }
        if (url.includes('/api/v1/uploads') && method === 'POST') {
          return jsonResponse({ upload_url: 'https://s3.example/put', object_key: 'org-1/proof.jpg' })
        }
        if (url.includes('s3.example/put')) {
          return new Response(null, { status: 200 })
        }
        if (url.includes('/api/v1/expenses') && method === 'POST') {
          expenseBody = JSON.parse(body)
          return jsonResponse({ id: 'exp-1' })
        }
        return jsonResponse([])
      }),
    )

    renderRoute(CARETAKER_ME, '/caretaker/s/complaint')
    await waitFor(() => expect(screen.getByTestId('complaint-none-open')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('complaint-new'))
    await waitFor(() => expect(screen.getByTestId('complaint-cat-water')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('complaint-cat-water'))
    await waitFor(() => expect(screen.getByTestId('pick-room-101')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('pick-room-101'))

    vi.useFakeTimers()
    fireEvent.pointerDown(screen.getByTestId('complaint-confirm'))
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    vi.useRealTimers()

    await waitFor(() => expect(complaintBody).not.toBeNull())
    expect(complaintBody).toMatchObject({ property_id: 'prop-1', room_id: 'r-101', category: 'water' })

    cleanup()
    renderRoute(CARETAKER_ME, '/caretaker/s/expense')
    await waitFor(() => expect(screen.getByTestId('expense-cat-groceries')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('expense-cat-groceries'))
    fireEvent.click(screen.getByTestId('expense-pad-5'))
    fireEvent.click(screen.getByTestId('expense-pad-0'))
    fireEvent.click(screen.getByTestId('expense-pad-0'))
    fireEvent.click(screen.getByTestId('expense-amount-next'))

    // Confirm disabled until bill photo attached
    expect(screen.getByTestId('expense-confirm')).toBeDisabled()
    const file = new File(['img'], 'bill.jpg', { type: 'image/jpeg' })
    fireEvent.change(screen.getByTestId('expense-bill-input'), { target: { files: [file] } })
    expect(screen.getByTestId('expense-confirm')).not.toBeDisabled()

    vi.useFakeTimers()
    fireEvent.pointerDown(screen.getByTestId('expense-confirm'))
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    vi.useRealTimers()

    await waitFor(() => expect(expenseBody).not.toBeNull())
    expect(expenseBody).toMatchObject({
      property_id: 'prop-1',
      category: 'groceries',
      amount_paise: 50000,
      bill_mode: 'has_bill',
      proof_path: 'org-1/proof.jpg',
    })
  })

  test('[SM-10/AC1,AC2] Owner approvals decides discount and Take cash records handover', async () => {
    let decided: Record<string, unknown> | null = null
    let handoverBody: Record<string, unknown> | null = null

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        if (url.includes('/api/v1/discount-requests') && url.includes('decide')) {
          decided = JSON.parse(body)
          return jsonResponse({ id: 'd-1', status: 'approved' })
        }
        if (url.includes('/api/v1/discount-requests')) {
          return jsonResponse([{ id: 'd-1', floor_rent_paise: 900000, requested_rent_paise: 800000, bed_label: '101-1' }])
        }
        if (url.includes('/api/v1/cash/balances')) {
          return jsonResponse([{ user_id: 'ct-1', full_name: 'Ravi', in_hand_paise: 1200000 }])
        }
        if (url.includes('/api/v1/cash/handovers') && method === 'POST') {
          handoverBody = JSON.parse(body)
          return jsonResponse({ id: 'h-1' })
        }
        return jsonResponse([])
      }),
    )

    renderRoute(OWNER_ME, '/owner/s/approvals')
    await waitFor(() => expect(screen.getByTestId('approval-approve')).toBeInTheDocument())

    vi.useFakeTimers()
    fireEvent.pointerDown(screen.getByTestId('approval-approve'))
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    vi.useRealTimers()

    await waitFor(() => expect(decided).toEqual({ decision: 'approved', note: null }))

    cleanup()
    renderRoute(OWNER_ME, '/owner/s/cash')
    await waitFor(() => expect(screen.getByTestId('cash-caretaker-ct-1')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('cash-caretaker-ct-1'))
    expect(screen.getByTestId('cash-take-label')).toHaveTextContent('12,000')

    vi.useFakeTimers()
    fireEvent.pointerDown(screen.getByTestId('cash-confirm'))
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    vi.useRealTimers()

    await waitFor(() => expect(handoverBody).toMatchObject({ caretaker_user_id: 'ct-1', amount_paise: 1200000 }))
  })

  test('Complaint: an open complaint is marked fixed with one hold', async () => {
    let patched: { url: string; body: Record<string, unknown> } | null = null
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        if (url.includes('/api/v1/complaints') && method === 'PATCH') {
          patched = { url, body: JSON.parse(body) }
          return jsonResponse({ id: 'cmp-9', status: 'resolved' })
        }
        if (url.includes('/api/v1/complaints')) {
          return jsonResponse([
            { id: 'cmp-9', category: 'water', room_label: '101', bed_label: null, title: 'No water', status: 'open' },
            { id: 'cmp-8', category: 'wifi', room_label: '102', bed_label: null, title: 'WiFi', status: 'resolved' },
          ])
        }
        return jsonResponse([])
      }),
    )

    renderRoute(CARETAKER_ME, '/caretaker/s/complaint')
    await waitFor(() => expect(screen.getByTestId('complaint-open-cmp-9')).toBeInTheDocument())
    expect(screen.queryByTestId('complaint-open-cmp-8')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('complaint-fix-cmp-9'))

    vi.useFakeTimers()
    fireEvent.pointerDown(screen.getByTestId('complaint-fix-confirm'))
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    vi.useRealTimers()

    await waitFor(() => expect(patched).not.toBeNull())
    expect(patched!.url).toContain('/api/v1/complaints/cmp-9')
    expect(patched!.body).toEqual({ status: 'resolved', resolution_note: 'Fixed' })
  })

  test('My cash shows what the caretaker holds and that it goes to the owner', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url } = await reqInfo(input, init)
        if (url.includes('/api/v1/cash/ledger')) {
          return jsonResponse({
            user_id: 'user-ct',
            full_name: 'Ravi Kumar',
            in_hand_paise: 400000,
            entries: [
              {
                entry_at: '2026-12-03T10:00:00+05:30',
                type: 'payment',
                id: 'p-1',
                property_name: 'Main PG',
                description: 'Arun',
                notes: null,
                amount_paise: 850000,
                voided: false,
                balance_paise: 400000,
              },
              {
                entry_at: '2026-12-02T10:00:00+05:30',
                type: 'handover',
                id: 'h-1',
                property_name: null,
                description: 'Given to Meera',
                notes: null,
                amount_paise: -450000,
                voided: false,
                balance_paise: -450000,
              },
            ],
          })
        }
        return jsonResponse([])
      }),
    )

    renderRoute(CARETAKER_ME, '/caretaker/s/mycash')
    await waitFor(() => expect(screen.getByTestId('my-cash-amount')).toHaveTextContent('4,000'))
    expect(screen.getByTestId('my-cash-give-owner')).toHaveTextContent('Give to the owner')
    expect(screen.getByTestId('my-cash-entries')).toHaveTextContent('Arun')
    expect(screen.getByTestId('my-cash-entries')).toHaveTextContent('Given to Meera')
  })

  test('the owner has no Collect or Expense screens in Simple Mode', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => jsonResponse([])))
    renderRoute(OWNER_ME, '/owner/s/collect')
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50))
    })
    expect(screen.queryByTestId('collect-pick')).not.toBeInTheDocument()
    expect(screen.queryByTestId('collect-nobody-owes')).not.toBeInTheDocument()
    expect(screen.queryByTestId('collect-nobody-owes')).not.toBeInTheDocument()
  })

  test('New people: pick a bed, the fixed charges show, hold to check in today', async () => {
    let approved: Record<string, unknown> | null = null
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        if (url.includes('/approve') && method === 'POST') {
          approved = JSON.parse(body)
          return jsonResponse({ resident_id: 'res-9', stay_id: 'st-9' })
        }
        if (url.includes('/api/v1/onboarding-requests/req-1')) {
          const withBed = url.includes('bed_id=b-2')
          return jsonResponse({
            id: 'req-1',
            property_id: 'prop-1',
            full_name: 'Suresh',
            selfie_url: 'https://s3.example/selfie.jpg',
            owner_must_approve: false,
            suggested: {
              rent_paise: withBed ? 850000 : null,
              deposit_paise: 1700000,
              maintenance_charge_paise: 50000,
              first_month_rent_paise: null,
            },
          })
        }
        if (url.includes('/api/v1/onboarding-requests')) {
          return jsonResponse([{ id: 'req-1', full_name: 'Suresh', owner_must_approve: false }])
        }
        if (url.includes('/bed-board')) {
          return jsonResponse({
            property: { id: 'prop-1', name: 'Main PG' },
            rooms: [
              {
                id: 'r-1',
                label: '101',
                beds: [
                  { id: 'b-1', label: 'A', status: 'occupied', is_active: true, stay: null },
                  { id: 'b-2', label: 'B', status: 'vacant', is_active: true, stay: null },
                ],
              },
            ],
          })
        }
        return jsonResponse([])
      }),
    )

    renderRoute(CARETAKER_ME, '/caretaker/s/waiting')
    await waitFor(() => expect(screen.getByTestId('waiting-person-req-1')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('waiting-person-req-1'))
    await waitFor(() => expect(screen.getByTestId('waiting-check-in')).not.toBeDisabled())
    expect(screen.getByTestId('waiting-selfie')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('waiting-check-in'))

    await waitFor(() => expect(screen.getByTestId('pick-bed-b-2')).toBeInTheDocument())
    expect(screen.queryByTestId('pick-bed-b-1')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('pick-bed-b-2'))

    await waitFor(() => expect(screen.getByTestId('waiting-rent')).toHaveTextContent('8,500'))
    expect(screen.getByTestId('waiting-deposit')).toHaveTextContent('17,000')
    expect(screen.getByTestId('waiting-maintenance')).toHaveTextContent('500')

    vi.useFakeTimers()
    fireEvent.pointerDown(screen.getByTestId('waiting-confirm'))
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    vi.useRealTimers()

    await waitFor(() => expect(approved).not.toBeNull())
    expect(approved).toMatchObject({
      bed_id: 'b-2',
      stay_type: 'monthly',
      rent_paise: 850000,
      deposit_paise: 1700000,
      maintenance_charge_paise: 50000,
      check_in_date: isoDaysFromToday(0),
    })
  })

  test('New people: where the owner approves, the caretaker sees that instead of Check in', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url } = await reqInfo(input, init)
        if (url.includes('/api/v1/onboarding-requests/req-1')) {
          return jsonResponse({ id: 'req-1', property_id: 'prop-1', full_name: 'Suresh', owner_must_approve: true })
        }
        if (url.includes('/api/v1/onboarding-requests')) {
          return jsonResponse([{ id: 'req-1', full_name: 'Suresh', owner_must_approve: true }])
        }
        return jsonResponse([])
      }),
    )
    renderRoute(CARETAKER_ME, '/caretaker/s/waiting')
    await waitFor(() => expect(screen.getByTestId('waiting-person-req-1')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('waiting-person-req-1'))
    expect(screen.getByTestId('waiting-owner-approves')).toBeInTheDocument()
    expect(screen.queryByTestId('waiting-check-in')).not.toBeInTheDocument()
  })
})
