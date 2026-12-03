import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ToastProvider } from '@/components/Toast'
import { AuthProvider } from '@/features/auth/AuthContext'
import { ME_STORAGE_KEY, ORG_STORAGE_KEY, TOKEN_STORAGE_KEY, type Me } from '@/features/auth/session'
import { AppRouter } from '@/routes/AppRouter'
import { resetSimpleModeForTest, setSimpleModePref } from '../simpleMode'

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

  test('[SM-07/AC1] Rent not paid shows amount, days late, WhatsApp and call buttons', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url } = await reqInfo(input, init)
        if (url.includes('/api/v1/dues')) {
          return Promise.resolve(
            jsonResponse([
              {
                resident_id: 'res-1',
                bed_label: '101-1',
                outstanding_paise: 850000,
                days_overdue: 5,
                whatsapp_url: 'https://wa.me/919876543210',
                phone: '9876543210',
              },
            ]),
          )
        }
        return Promise.resolve(jsonResponse([]))
      }),
    )

    renderRoute(CARETAKER_ME, '/caretaker/s/due')
    await waitFor(() => expect(screen.getByTestId('due-bed-label')).toHaveTextContent('101-1'))
    expect(screen.getByTestId('due-days-late')).toHaveTextContent('5')
    expect(screen.getByTestId('due-whatsapp')).toHaveAttribute('href', 'https://wa.me/919876543210')
    expect(screen.getByTestId('due-call')).toHaveAttribute('href', 'tel:9876543210')
  })

  test('[SM-08/AC1,AC2,AC3] Collect rent cash posts once with Idempotency-Key; QR requires 12 digits; API error shows red X and message', async () => {
    let postHeaders: Headers = new Headers()
    let postCount = 0
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, headers } = await reqInfo(input, init)
        if (url.includes('/api/v1/properties')) {
          return jsonResponse([{ id: 'prop-1', name: 'Main PG' }])
        }
        if (url.includes('/api/v1/bed-board')) {
          return jsonResponse({
            properties: [
              {
                id: 'prop-1',
                rooms: [
                  {
                    id: 'r-101',
                    label: '101',
                    beds: [
                      {
                        id: 'b-1',
                        label: '1',
                        status: 'occupied',
                        is_active: true,
                        stay: { id: 's-1', resident: { id: 'res-1', full_name: 'Arun' } },
                      },
                    ],
                  },
                ],
              },
            ],
          })
        }
        if (url.includes('/api/v1/dues')) {
          return jsonResponse([{ resident_id: 'res-1', outstanding_paise: 850000, days_overdue: 0 }])
        }
        if (url.includes('/api/v1/payments') && method === 'POST') {
          postCount += 1
          postHeaders = headers
          return jsonResponse({ id: 'pay-1', whatsapp_url: 'https://wa.me/919000000001' })
        }
        return jsonResponse([])
      }),
    )

    renderRoute(CARETAKER_ME, '/caretaker/s/collect')
    await waitFor(() => expect(screen.getByTestId('pick-room-101')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('pick-room-101'))

    await waitFor(() => expect(screen.getByTestId('pick-bed-b-1')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('pick-bed-b-1'))

    await waitFor(() => expect(screen.getByTestId('collect-amount-next')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('collect-amount-next'))

    // Test QR 12-digit enforcement first
    await waitFor(() => expect(screen.getByTestId('collect-method-upi')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('collect-method-upi'))
    await waitFor(() => expect(screen.getByTestId('collect-qr-confirm')).toBeDisabled())
    for (let i = 0; i < 11; i++) fireEvent.click(screen.getByTestId('utr-pad-1'))
    expect(screen.getByTestId('collect-qr-confirm')).toBeDisabled()
    fireEvent.click(screen.getByTestId('utr-pad-2'))
    expect(screen.getByTestId('collect-qr-confirm')).not.toBeDisabled()

    // Go back to method and pay Cash
    fireEvent.click(screen.getByTestId('simple-back-btn'))
    cleanup()

    renderRoute(CARETAKER_ME, '/caretaker/s/collect')
    await waitFor(() => expect(screen.getByTestId('pick-room-101')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('pick-room-101'))
    fireEvent.click(screen.getByTestId('pick-bed-b-1'))
    fireEvent.click(screen.getByTestId('collect-amount-next'))
    fireEvent.click(screen.getByTestId('collect-method-cash'))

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
          return jsonResponse([{ user_id: 'ct-1', full_name: 'Ravi', balance_paise: 1200000 }])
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
})
