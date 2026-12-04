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
    expect(screen.getByTestId('room-free-201')).toHaveTextContent('1/2') // part full: 1 of 2 beds empty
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

  test('Tenants: pick the building, see everyone by room with what they owe, open a person, and show the join QR', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method } = await reqInfo(input, init)
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (url.includes('/api/v1/properties')) {
          return jsonResponse([
            { id: 'prop-1', name: 'Main PG', qr_slug: 'main' },
            { id: 'prop-2', name: 'Lake PG', qr_slug: 'lake' },
          ])
        }
        if (url.includes('/api/v1/bed-board')) {
          const bed = (id: string, label: string, status: string, resident: { id: string; full_name: string } | null) => ({
            id,
            label,
            status,
            is_active: true,
            base_rent_paise: 800000,
            stay: resident ? { status: 'active', resident } : null,
          })
          return jsonResponse({
            properties: [
              { id: 'prop-1', rooms: [{ id: 'r-1', label: '101', beds: [bed('b-1', 'A', 'occupied', { id: 'res-1', full_name: 'Arun' })] }] },
              {
                id: 'prop-2',
                rooms: [
                  { id: 'r-10', label: '10', beds: [bed('b-10', 'A', 'on_notice', { id: 'res-3', full_name: 'Kiran' })] },
                  {
                    id: 'r-2',
                    label: '2',
                    beds: [bed('b-2', 'B', 'occupied', { id: 'res-2', full_name: 'Meera' }), bed('b-3', 'C', 'vacant', null)],
                  },
                ],
              },
            ],
          })
        }
        if (url.includes('/api/v1/residents/res-1/ledger')) {
          return jsonResponse({ resident_id: 'res-1', full_name: 'Arun', outstanding_paise: 0, late_fees: [], whatsapp_url: null, pay_to: null, entries: [] })
        }
        if (url.includes('/api/v1/residents/res-1')) {
          return jsonResponse({
            id: 'res-1',
            full_name: 'Arun',
            phone: '9000000001',
            selfie_url: null,
            current_stay: { room_label: '101', bed_label: 'A', status: 'active', expected_vacate_date: null },
            past_stays: [],
          })
        }
        if (url.includes('/api/v1/dues')) return jsonResponse([{ resident_id: 'res-2', unpaid_months: 1, outstanding_paise: 800000 }])
        return jsonResponse([])
      }),
    )

    renderRoute(OWNER_ME, '/owner/s/people')
    await waitFor(() => expect(screen.getByTestId('pick-building-prop-2')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('pick-building-prop-2'))

    expect(screen.getByTestId('people-building')).toHaveTextContent('Lake PG')
    const rows = screen.getAllByTestId(/^person-res-/)
    expect(rows.map((r) => r.dataset.testid)).toEqual(['person-res-2', 'person-res-3']) // room 2 before room 10
    expect(screen.queryByTestId('person-res-1')).not.toBeInTheDocument() // other building
    await waitFor(() => expect(screen.getByTestId('person-owes-res-2')).toHaveTextContent('8,000'))
    expect(screen.queryByTestId('person-owes-res-3')).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId('people-add'))
    expect(screen.getByTestId('people-join-qr')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('people-join-back'))

    fireEvent.click(screen.getByTestId('people-building'))
    expect(screen.getByTestId('pick-building-prop-1')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('pick-building-prop-1'))
    fireEvent.click(screen.getByTestId('person-res-1'))
    await waitFor(() => expect(screen.getByTestId('tenant-card')).toBeInTheDocument())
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

  async function holdAndSend(testId: string) {
    vi.useFakeTimers()
    fireEvent.pointerDown(screen.getByTestId(testId))
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    // Let the save finish and its queued updates run before going back to real timers
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100)
    })
    vi.useRealTimers()
  }

  test('Leaving: the caretaker gives notice with the last day shown first, and takes it back', async () => {
    let stayStatus = 'active'
    const posts: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method } = await reqInfo(input, init)
        if (method === 'POST') {
          posts.push(url.replace(/^.*\/api\/v1/, ''))
          return jsonResponse({ id: 'st-1' })
        }
        if (url.includes('/ledger')) {
          return jsonResponse({ resident_id: 'res-9', full_name: 'Meera Nair', outstanding_paise: 0, late_fees: [], whatsapp_url: null, pay_to: null, entries: [] })
        }
        if (url.includes('/api/v1/residents/res-9')) {
          return jsonResponse({
            id: 'res-9',
            full_name: 'Meera Nair',
            phone: '9000000009',
            selfie_url: null,
            current_stay: { id: 'st-1', property_id: 'prop-1', room_label: '201', bed_label: 'B', status: stayStatus, stay_type: 'monthly', expected_vacate_date: stayStatus === 'on_notice' ? isoDaysFromToday(20) : null },
            past_stays: [],
          })
        }
        if (url.includes('/api/v1/properties/prop-1')) return jsonResponse({ id: 'prop-1', name: 'Main PG', notice_deadline_day: 5 })
        return jsonResponse([])
      }),
    )

    renderRoute(CARETAKER_ME, '/caretaker/s/tenant/res-9')
    await waitFor(() => expect(screen.getByTestId('tenant-leave-btn')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('tenant-leave-btn'))
    expect(screen.queryByTestId('stay-withdraw')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('stay-give-notice'))
    // Nobody picks a date: the last day follows the building's notice rule and is shown before saving
    await waitFor(() => expect(screen.getByTestId('stay-last-day')).not.toHaveTextContent('…'))
    await holdAndSend('stay-confirm')
    await waitFor(() => expect(posts).toEqual(['/stays/st-1/notice']))
    cleanup()

    stayStatus = 'on_notice'
    renderRoute(CARETAKER_ME, '/caretaker/s/tenant/res-9')
    await waitFor(() => expect(screen.getByTestId('tenant-leaving')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('tenant-leave-btn'))
    expect(screen.queryByTestId('stay-give-notice')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('stay-withdraw'))
    await holdAndSend('stay-confirm')
    await waitFor(() => expect(posts).toEqual(['/stays/st-1/notice', '/stays/st-1/withdraw-notice']))
  })

  test('Leaving: the owner marks a move-out today, then returns the deposit by UPI and sends it on WhatsApp', async () => {
    const posts: { url: string; body: unknown }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        if (method === 'POST') {
          posts.push({ url: url.replace(/^.*\/api\/v1/, ''), body: body ? JSON.parse(body) : null })
          if (url.endsWith('/settlement')) {
            return jsonResponse({ net_refund_paise: 650000, settlement_url: 'https://x/s/abc', whatsapp_url: 'https://wa.me/919000000009?text=deposit' })
          }
          return jsonResponse({ id: 'st-1' })
        }
        if (url.includes('/settlement-preview')) {
          return jsonResponse({ deposit_held_paise: 1000000, exit_deduction_paise: 150000, pending_dues_paise: 200000, suggested_net_refund_paise: 650000 })
        }
        if (url.includes('/ledger')) {
          return jsonResponse({ resident_id: 'res-9', full_name: 'Meera Nair', outstanding_paise: 200000, late_fees: [], whatsapp_url: null, pay_to: null, entries: [] })
        }
        if (url.includes('/api/v1/residents/res-9')) {
          return jsonResponse({
            id: 'res-9',
            full_name: 'Meera Nair',
            phone: '9000000009',
            selfie_url: null,
            current_stay: { id: 'st-1', property_id: 'prop-1', room_label: '201', bed_label: 'B', status: 'on_notice', stay_type: 'monthly', expected_vacate_date: isoDaysFromToday(2) },
            past_stays: [],
          })
        }
        return jsonResponse([])
      }),
    )

    renderRoute(OWNER_ME, '/owner/s/tenant/res-9')
    await waitFor(() => expect(screen.getByTestId('tenant-leave-btn')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('tenant-leave-btn'))
    fireEvent.click(screen.getByTestId('stay-move-out'))
    // What they still owe is shown before the move-out is saved
    expect(screen.getByTestId('stay-still-owes')).toHaveTextContent('2,000')
    await holdAndSend('stay-confirm')
    await waitFor(() => expect(posts[0]).toMatchObject({ url: '/stays/st-1/move-out', body: { actual_vacate_date: isoDaysFromToday(0) } }))

    // Straight on to the deposit: deposit, minus the agreed exit deduction and unpaid rent, nothing typed
    await waitFor(() => expect(screen.getByTestId('deposit-return')).toBeInTheDocument(), { timeout: 4000 })
    expect(screen.getByTestId('deposit-deposit')).toHaveTextContent('10,000')
    expect(screen.getByTestId('deposit-exit-deduction')).toHaveTextContent('1,500')
    expect(screen.getByTestId('deposit-dues')).toHaveTextContent('2,000')
    expect(screen.getByTestId('deposit-net')).toHaveTextContent('6,500')
    expect(screen.getByTestId('deposit-full-page')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('deposit-method-upi'))
    await holdAndSend('deposit-confirm')
    await waitFor(() =>
      expect(posts[1]).toEqual({ url: '/stays/st-1/settlement', body: { other_deductions_paise: 0, refund_method: 'upi' } }),
    )
  })

  test('Bed board: a vacant bed shows the join QR, and the leaving screen opens the person', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url } = await reqInfo(input, init)
        if (url.includes('/api/v1/properties')) return jsonResponse([{ id: 'prop-1', name: 'Main PG', qr_slug: 'main-pg' }])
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
                        status: 'on_notice',
                        is_active: true,
                        base_rent_paise: 900000,
                        stay: { status: 'on_notice', expected_vacate_date: isoDaysFromToday(3), resident: { id: 'res-9', full_name: 'Meera Nair' } },
                      },
                    ],
                  },
                ],
              },
            ],
          })
        }
        return jsonResponse([])
      }),
    )

    renderRoute(CARETAKER_ME, '/caretaker/s/beds')
    await waitFor(() => expect(screen.getByTestId('room-square-201')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('room-square-201'))
    fireEvent.click(screen.getByTestId('empty-bed-detail-b-1'))
    expect(screen.getByTestId('join-qr')).toHaveTextContent('201-A')
    await waitFor(() => expect(screen.getByTestId('join-qr-image')).toHaveAttribute('src', 'data:image/png;base64,QR'))
    fireEvent.click(screen.getByTestId('join-qr-back'))
    expect(screen.getByTestId('empty-bed-detail-b-2')).toBeInTheDocument()
    cleanup()

    renderRoute(CARETAKER_ME, '/caretaker/s/leaving')
    await waitFor(() => expect(screen.getByTestId('leaving-name')).toHaveTextContent('Meera Nair'))
    fireEvent.click(screen.getByTestId('leaving-open-tenant'))
    await waitFor(() => expect(screen.getByTestId('tenant-loading')).toBeInTheDocument())
  })

  test('This month: what came in, what was spent and what is left, with the checks one tap away', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url } = await reqInfo(input, init)
        if (url.includes('/api/v1/dashboard')) {
          return jsonResponse({
            pnl: [
              { property_id: 'prop-1', property_name: 'Main PG', collected_verified_paise: 3000000, collected_cash_paise: 1250000, provisional_paise: 600000, flagged_paise: 0, expenses_paise: 980000, net_paise: 3270000 },
            ],
            occupancy: [],
            attention: { pending_onboarding: 0, pending_discounts: 0, flagged_expenses_unreviewed: 1, provisional_payments_older_than_3_days: 2, flagged_payments: 0, cash_in_hand_total_paise: 0, overstaying_residents: 0 },
          })
        }
        if (url.includes('/api/v1/home')) {
          return jsonResponse({ role: 'owner', beds: { total: 4, occupied: 3, vacant: 1, on_notice: 0, reserved: 0 }, pending_checkins: 0, dues_count: 2, dues_paise: 1700000, overdue_count: 0, overdue_paise: 0, open_complaints: 0, moving_out_soon: [], pending_discounts: 0, cash_in_hand_paise: 0, setup: null })
        }
        if (url.includes('/unverified-payments')) return jsonResponse([])
        return jsonResponse([])
      }),
    )
    renderRoute(OWNER_ME, '/owner/s/month')
    await waitFor(() => expect(screen.getByTestId('month-left')).toHaveTextContent('32,700'))
    expect(screen.getByTestId('month-in')).toHaveTextContent('42,500')
    expect(screen.getByTestId('month-out')).toHaveTextContent('9,800')
    await waitFor(() => expect(screen.getByTestId('month-due')).toHaveTextContent('17,000'))
    expect(screen.getByTestId('month-check-upi')).toHaveTextContent('6,000')
    expect(screen.getByTestId('month-check-expense')).toHaveTextContent('1')
    fireEvent.click(screen.getByTestId('month-check-upi'))
    await waitFor(() => expect(screen.getByTestId('upi-all-clear')).toBeInTheDocument())
  })

  test('UPI check: the owner says money came or did not, and a statement file checks them all', async () => {
    const posts: { url: string; body: string }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        // A file upload's body can't be read back as text in jsdom, so answer it before reading the request.
        if ((input instanceof Request ? input.url : String(input)).includes('/reconciliation/imports')) {
          posts.push({ url: '/reconciliation/imports', body: '' })
          return jsonResponse({ import_id: 'imp-1', row_count: 5, matched_count: 3, mismatch_count: 1, unmatched_count: 1 })
        }
        const { url, method, body } = await reqInfo(input, init)
        if (method === 'POST') {
          posts.push({ url: url.replace(/^.*\/api\/v1/, ''), body })
          return jsonResponse({ id: 'pay-1' })
        }
        if (url.includes('/unverified-payments')) {
          return jsonResponse([
            { id: 'pay-1', resident_name: 'Arun', amount_paise: 600000, method: 'upi', received_at: '2026-11-28T10:00:00Z', received_by_name: 'Ravi', status: 'provisional' },
          ])
        }
        return jsonResponse([])
      }),
    )
    renderRoute(OWNER_ME, '/owner/s/upi')
    await waitFor(() => expect(screen.getByTestId('upi-row-pay-1')).toHaveTextContent('6,000'))
    fireEvent.click(screen.getByTestId('upi-row-pay-1'))
    expect(screen.getByTestId('upi-name')).toHaveTextContent('Arun')
    await holdAndSend('upi-came')
    await waitFor(() => expect(posts.map((p) => p.url)).toEqual(['/payments/pay-1/verify']))
    cleanup()

    renderRoute(OWNER_ME, '/owner/s/upi')
    await waitFor(() => expect(screen.getByTestId('upi-row-pay-1')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('upi-row-pay-1'))
    await holdAndSend('upi-not-came')
    await waitFor(() => expect(posts[1]?.url).toBe('/payments/pay-1/flag'))
    expect(JSON.parse(posts[1].body)).toEqual({ reason: 'Owner: the money did not come' })
    cleanup()

    renderRoute(OWNER_ME, '/owner/s/upi')
    await waitFor(() => expect(screen.getByTestId('upi-statement')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('upi-statement'))
    fireEvent.click(screen.getByTestId('upi-source-paytm_business'))
    const file = new File(['date,amount\n'], 'statement.csv', { type: 'text/csv' })
    fireEvent.change(screen.getByTestId('upi-file'), { target: { files: [file] } })
    await waitFor(() => expect(screen.getByTestId('upi-matched')).toHaveTextContent('3'))
    expect(screen.getByTestId('upi-mismatch')).toHaveTextContent('1')
    expect(screen.getByTestId('upi-unmatched')).toHaveTextContent('1')
    expect(posts[2].url).toBe('/reconciliation/imports')
    expect(screen.getByTestId('upi-full-page')).toBeInTheDocument()
  })

  test('Approvals: after the discounts, the owner says OK or not OK to a no-bill spend', async () => {
    const posts: { url: string; body: string }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        if (method === 'POST') {
          posts.push({ url: url.replace(/^.*\/api\/v1/, ''), body })
          return jsonResponse({ id: 'exp-1' })
        }
        if (url.includes('/api/v1/expenses')) {
          return jsonResponse([
            { id: 'exp-1', category: 'water_tanker', amount_paise: 120000, notes: 'Tanker, morning', proof_path: '', created_by: 'user-ct', voided_at: null },
          ])
        }
        if (url.includes('/api/v1/staff')) return jsonResponse([{ user_id: 'user-ct', full_name: 'Ravi Kumar' }])
        return jsonResponse([])
      }),
    )
    renderRoute(OWNER_ME, '/owner/s/approvals')
    await waitFor(() => expect(screen.getByTestId('expense-check')).toHaveTextContent('1,200'))
    await waitFor(() => expect(screen.getByTestId('expense-check')).toHaveTextContent('Ravi Kumar'))
    await holdAndSend('expense-check-ok')
    await waitFor(() => expect(posts.map((p) => p.url)).toEqual(['/expenses/exp-1/review']))
    cleanup()

    renderRoute(OWNER_ME, '/owner/s/approvals')
    await waitFor(() => expect(screen.getByTestId('expense-check')).toBeInTheDocument())
    await holdAndSend('expense-check-not-ok')
    await waitFor(() => expect(posts[1]?.url).toBe('/expenses/exp-1/void'))
    expect(JSON.parse(posts[1].body)).toEqual({ reason: 'Owner said this spend is not OK' })
  })

  test('Tenant card: the late fee shows for both; only the owner can cancel it', async () => {
    const posts: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method } = await reqInfo(input, init)
        if (method === 'POST') {
          posts.push(url.replace(/^.*\/api\/v1/, ''))
          return jsonResponse({ id: 'inv-3' })
        }
        if (url.includes('/ledger')) {
          return jsonResponse({
            resident_id: 'res-9',
            full_name: 'Meera Nair',
            outstanding_paise: 920000,
            late_fees: [{ invoice_id: 'inv-3', invoice_no: 'INV-3', days_late: 4, fee_paise: 20000 }],
            whatsapp_url: null,
            pay_to: null,
            entries: [],
          })
        }
        if (url.includes('/api/v1/residents/res-9')) {
          return jsonResponse({ id: 'res-9', full_name: 'Meera Nair', phone: null, selfie_url: null, current_stay: null, past_stays: [] })
        }
        return jsonResponse([])
      }),
    )
    renderRoute(CARETAKER_ME, '/caretaker/s/tenant/res-9')
    await waitFor(() => expect(screen.getByTestId('tenant-late-fee')).toHaveTextContent('200'))
    expect(screen.queryByTestId('tenant-late-fee-cancel')).not.toBeInTheDocument()
    cleanup()

    renderRoute(OWNER_ME, '/owner/s/tenant/res-9')
    await waitFor(() => expect(screen.getByTestId('tenant-late-fee-cancel')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('tenant-late-fee-cancel'))
    expect(screen.getByTestId('late-fee-confirm')).toHaveTextContent('200')
    await holdAndSend('late-fee-cancel-confirm')
    await waitFor(() => expect(posts).toEqual(['/invoices/inv-3/cancel-late-fee']))
  })

  test('Setup: add a building by name, then a room with its beds and rent, change a rent, and who lets tenants in', async () => {
    const calls: { method: string; url: string; body: unknown }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        const path = url.replace(/^.*\/api\/v1/, '')
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (method !== 'GET') {
          calls.push({ method, url: path, body: body ? JSON.parse(body) : null })
          if (path === '/properties') return jsonResponse({ id: 'prop-2', name: 'Lake View PG' })
          if (path.endsWith('/rooms')) return jsonResponse({ id: 'r-9', label: '305', beds: [], warning: null })
          return jsonResponse(path.endsWith('bulk-update') ? [] : { id: 'prop-2' })
        }
        if (path.startsWith('/properties/prop-2/bed-board')) {
          return jsonResponse({
            rooms: [
              { id: 'r-1', label: '101', floor: 1, sharing: 2, is_ac: false, beds: [
                { id: 'b-1', label: 'A', status: 'vacant', base_rent_paise: 800000, is_active: true, stay: null },
                { id: 'b-2', label: 'B', status: 'vacant', base_rent_paise: 800000, is_active: true, stay: null },
              ] },
            ],
          })
        }
        if (path.startsWith('/properties/prop-2')) {
          return jsonResponse({ id: 'prop-2', name: 'Lake View PG', upi_vpa: null, upi_payee_name: null, checkin_needs_owner: false })
        }
        if (path.startsWith('/properties')) return jsonResponse([{ id: 'prop-1', name: 'Main PG' }])
        return jsonResponse([])
      }),
    )

    renderRoute(OWNER_ME, '/owner/s/setup')
    await waitFor(() => expect(screen.getByTestId('setup-building-prop-1')).toHaveTextContent('Main PG'))
    fireEvent.click(screen.getByTestId('setup-add-building-btn'))
    expect(screen.getByTestId('setup-building-save')).toBeDisabled()
    fireEvent.change(screen.getByTestId('setup-building-name'), { target: { value: 'Lake View PG' } })
    fireEvent.click(screen.getByTestId('setup-building-save'))
    await waitFor(() => expect(calls[0]).toEqual({ method: 'POST', url: '/properties', body: { name: 'Lake View PG' } }))

    // The new building's own screen: its rooms, then a new room on number pads
    await waitFor(() => expect(screen.getByTestId('setup-room-101')).toHaveTextContent('8,000'))
    expect(screen.getByTestId('setup-upi-id')).toHaveTextContent('Not set')
    fireEvent.click(screen.getByTestId('setup-add-room'))
    for (const d of ['3', '0', '5']) fireEvent.click(screen.getByTestId(`room-pad-${d}`))
    fireEvent.click(screen.getByTestId('setup-room-next'))
    fireEvent.click(screen.getByTestId('setup-beds-3'))
    fireEvent.click(screen.getByTestId('setup-beds-next'))
    // Rent starts from the other rooms' rent: clear it and type 9000
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByTestId('rent-pad-backspace'))
    for (const d of ['9', '0', '0', '0']) fireEvent.click(screen.getByTestId(`rent-pad-${d}`))
    fireEvent.click(screen.getByTestId('setup-rent-save'))
    await waitFor(() =>
      expect(calls[1]).toEqual({
        method: 'POST',
        url: '/properties/prop-2/rooms',
        body: { label: '305', sharing: 3, is_ac: false, base_rent_paise: 900000 },
      }),
    )

    // A room's rent: tap it, then "rent" for all its beds, type the new rent
    await waitFor(() => expect(screen.getByTestId('setup-building')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('setup-room-101'))
    fireEvent.click(screen.getByTestId('room-all-rent'))
    // It starts at the room's rent (8000): make it 8500
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByTestId('rent-pad-backspace'))
    for (const d of ['5', '0', '0']) fireEvent.click(screen.getByTestId(`rent-pad-${d}`))
    fireEvent.click(screen.getByTestId('setup-rent-save'))
    await waitFor(() =>
      expect(calls[2]).toEqual({ method: 'POST', url: '/properties/prop-2/rooms/bulk-update', body: { room_ids: ['r-1'], bed_rent_paise: 850000 } }),
    )

    // Who lets new tenants in: one tap saves it
    await waitFor(() => expect(screen.getByTestId('setup-caretaker-too')).toHaveAttribute('aria-pressed', 'true'))
    fireEvent.click(screen.getByTestId('setup-only-me'))
    await waitFor(() => expect(calls[3]).toEqual({ method: 'PATCH', url: '/properties/prop-2', body: { checkin_needs_owner: true } }))
  })

  test('Setup: the camera reads the shop UPI QR and the owner says yes', async () => {
    let qrBody: unknown = null
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        if (method === 'POST' && url.endsWith('/upi-from-qr')) {
          qrBody = JSON.parse(body)
          return jsonResponse({ upi_vpa: 'sunrise@ybl', upi_payee_name: 'Sunrise PG', upi_mcc: null, warning: null })
        }
        if (url.includes('/bed-board')) return jsonResponse({ rooms: [] })
        if (url.includes('/api/v1/properties/prop-1')) {
          return jsonResponse({ id: 'prop-1', name: 'Main PG', upi_vpa: null, upi_payee_name: null, checkin_needs_owner: true })
        }
        if (url.includes('/api/v1/properties')) return jsonResponse([{ id: 'prop-1', name: 'Main PG' }])
        return jsonResponse([])
      }),
    )
    const scan = await import('@/features/properties/qrScan')
    vi.spyOn(scan, 'startScan').mockImplementation(async (_video, onText) => {
      setTimeout(() => onText('upi://pay?pa=sunrise@ybl&pn=Sunrise%20PG'), 0)
      return () => {}
    })
    vi.stubGlobal('navigator', { ...navigator, mediaDevices: { getUserMedia: vi.fn() } })

    renderRoute(OWNER_ME, '/owner/s/setup/b/prop-1')
    await waitFor(() => expect(screen.getByTestId('setup-only-me')).toHaveAttribute('aria-pressed', 'true'))
    fireEvent.click(screen.getByTestId('setup-upi'))
    await waitFor(() => expect(screen.getByTestId('setup-upi-scanned')).toHaveTextContent('sunrise@ybl'))
    expect(qrBody).toEqual({ qr_text: 'upi://pay?pa=sunrise@ybl&pn=Sunrise%20PG' })
    fireEvent.click(screen.getByTestId('setup-upi-yes'))
    expect(screen.getByTestId('setup-building')).toBeInTheDocument()
  })

  test('Setup: add a caretaker by name and phone; the app makes the password to send on WhatsApp; stop access', async () => {
    const calls: { method: string; url: string; body: Record<string, unknown> | null }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        const path = url.replace(/^.*\/api\/v1/, '')
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (method !== 'GET') {
          calls.push({ method, url: path, body: body ? JSON.parse(body) : null })
          return jsonResponse({ user_id: 'u-9', full_name: 'Suresh', phone: '9876543210', role: 'caretaker', assigned_property_ids: ['prop-1'], is_active: true, existing_account: false })
        }
        if (path.startsWith('/staff')) {
          return jsonResponse([
            { user_id: 'user-owner', full_name: 'Meera Nair', phone: '9000000001', role: 'owner', assigned_property_ids: [], is_active: true },
            { user_id: 'user-ct', full_name: 'Ravi Kumar', phone: '9000000002', role: 'caretaker', assigned_property_ids: ['prop-1'], is_active: true },
          ])
        }
        if (path.startsWith('/properties')) return jsonResponse([{ id: 'prop-1', name: 'Main PG' }])
        return jsonResponse([])
      }),
    )
    renderRoute(OWNER_ME, '/owner/s/setup/staff')
    await waitFor(() => expect(screen.getByTestId('staff-user-ct')).toHaveTextContent('Ravi Kumar'))
    expect(screen.queryByTestId('staff-user-owner')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('staff-add'))
    fireEvent.change(screen.getByTestId('staff-name'), { target: { value: 'Suresh' } })
    fireEvent.click(screen.getByTestId('staff-name-next'))
    for (const d of '987654321') fireEvent.click(screen.getByTestId(`phone-pad-${d}`))
    expect(screen.getByTestId('staff-save')).toBeDisabled()
    fireEvent.click(screen.getByTestId('phone-pad-0'))
    fireEvent.click(screen.getByTestId('staff-save'))
    await waitFor(() => expect(screen.getByTestId('staff-added')).toBeInTheDocument())
    const sent = calls[0].body!
    expect(sent).toMatchObject({ full_name: 'Suresh', phone: '9876543210', role: 'caretaker', property_ids: ['prop-1'] })
    expect(String(sent.password)).toMatch(/^[0-9]{8}$/)
    expect(screen.getByTestId('staff-password')).toHaveTextContent(String(sent.password))
    const wa = screen.getByTestId('staff-send-login').getAttribute('href')!
    expect(wa.startsWith('https://wa.me/919876543210?text=')).toBe(true)
    expect(decodeURIComponent(wa)).toContain(String(sent.password))
    cleanup()

    renderRoute(OWNER_ME, '/owner/s/setup/staff')
    await waitFor(() => expect(screen.getByTestId('staff-user-ct')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('staff-user-ct'))
    vi.useFakeTimers()
    fireEvent.pointerDown(screen.getByTestId('staff-stop'))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1100)
    })
    vi.useRealTimers()
    await waitFor(() => expect(calls[1]).toEqual({ method: 'PATCH', url: '/staff/user-ct', body: { is_active: false } }))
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

  test('the owner has no Collect screen in Simple Mode', async () => {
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

  test('Tenant details: ID photo, police check and food save in one tap; the owner fixes the rent on the number pad', async () => {
    const calls: { method: string; url: string; body: unknown }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        const path = url.replace(/^.*\/api\/v1/, '')
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (method !== 'GET') {
          calls.push({ method, url: path, body: body ? JSON.parse(body) : null })
          return jsonResponse({ id: 'x' })
        }
        if (path.startsWith('/residents/res-9/ledger')) {
          return jsonResponse({ resident_id: 'res-9', full_name: 'Meera Nair', outstanding_paise: 0, late_fees: [], whatsapp_url: null, pay_to: null, entries: [] })
        }
        if (path.startsWith('/residents/res-9')) {
          return jsonResponse({
            id: 'res-9',
            full_name: 'Meera Nair',
            phone: '9000000009',
            selfie_url: 'https://files.test/selfie.jpg',
            id_doc_url: 'https://files.test/id.jpg',
            police_verification_status: 'pending',
            food_preference: null,
            vehicle_number: null,
            current_stay: { id: 'stay-9', room_label: '201', bed_label: 'B', status: 'active', check_in_date: '2026-06-01', rent_paise: 900000, deposit_paise: 1800000, expected_vacate_date: null },
            past_stays: [],
          })
        }
        return jsonResponse([])
      }),
    )

    renderRoute(OWNER_ME, '/owner/s/tenant/res-9')
    await waitFor(() => expect(screen.getByTestId('tenant-details-btn')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('tenant-details-btn'))
    await waitFor(() => expect(screen.getByTestId('tenant-details')).toBeInTheDocument())

    fireEvent.click(screen.getByTestId('details-photo-1'))
    expect(screen.getByTestId('details-photo')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('details-back'))

    fireEvent.click(screen.getByTestId('details-police-verified'))
    await waitFor(() =>
      expect(calls[0]).toEqual({
        method: 'PATCH',
        url: '/residents/res-9/profile',
        body: { police_verification_status: 'verified', police_verification_date: isoDaysFromToday(0) },
      }),
    )
    fireEvent.click(screen.getByTestId('details-food-veg'))
    await waitFor(() => expect(calls[1]).toEqual({ method: 'PATCH', url: '/residents/res-9/profile', body: { food_preference: 'veg' } }))

    expect(screen.getByTestId('details-rent-btn')).toHaveTextContent('9,000')
    fireEvent.click(screen.getByTestId('details-rent-btn'))
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByTestId('details-pad-backspace'))
    for (const d of ['9', '5', '0', '0']) fireEvent.click(screen.getByTestId(`details-pad-${d}`))
    fireEvent.click(screen.getByTestId('details-money-save'))
    await waitFor(() => expect(calls[2]).toEqual({ method: 'PATCH', url: '/stays/stay-9', body: { rent_paise: 950000 } }))
  })

  test('Tenant details: a caretaker sets police check and food but not the rent or dates', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method } = await reqInfo(input, init)
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (url.includes('/residents/res-9/ledger')) {
          return jsonResponse({ resident_id: 'res-9', full_name: 'Meera', outstanding_paise: 0, late_fees: [], whatsapp_url: null, pay_to: null, entries: [] })
        }
        if (url.includes('/residents/res-9')) {
          return jsonResponse({
            id: 'res-9', full_name: 'Meera', phone: '9000000009', selfie_url: null, id_doc_url: null,
            police_verification_status: 'pending', food_preference: null, vehicle_number: null,
            current_stay: { id: 'stay-9', room_label: '201', bed_label: 'B', status: 'active', check_in_date: '2026-06-01', rent_paise: 900000, deposit_paise: 0 },
            past_stays: [],
          })
        }
        return jsonResponse([])
      }),
    )
    renderRoute(CARETAKER_ME, '/caretaker/s/tenant/res-9')
    await waitFor(() => expect(screen.getByTestId('tenant-details-btn')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('tenant-details-btn'))
    await waitFor(() => expect(screen.getByTestId('details-police-pending')).toHaveAttribute('aria-pressed', 'true'))
    expect(screen.queryByTestId('details-rent-btn')).not.toBeInTheDocument()
    expect(screen.queryByTestId('details-joined-btn')).not.toBeInTheDocument()
  })

  test('Tenants: the moved-out list shows people who left this building, and opens their card', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method } = await reqInfo(input, init)
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (url.includes('/api/v1/properties')) return jsonResponse([{ id: 'prop-1', name: 'Main PG', qr_slug: 'main' }])
        if (url.includes('/api/v1/bed-board')) return jsonResponse({ properties: [{ id: 'prop-1', rooms: [] }] })
        if (url.includes('/api/v1/residents?') || url.includes('/api/v1/residents/list') || /\/residents(\?|$)/.test(url)) {
          return jsonResponse([
            { id: 'res-old', full_name: 'Suresh', phone: '9', property_id: 'prop-1', property_name: 'Main PG', stay_id: 's-1', stay_status: 'vacated', stay_type: 'monthly', room_label: '101', bed_label: 'A', rent_paise: 0, check_in_date: '2026-01-01', expected_vacate_date: null, outstanding_paise: 50000 },
            { id: 'res-other', full_name: 'Other', phone: '9', property_id: 'prop-9', property_name: 'X', stay_id: 's-2', stay_status: 'vacated', stay_type: 'monthly', room_label: '1', bed_label: 'A', rent_paise: 0, check_in_date: '2026-01-01', expected_vacate_date: null, outstanding_paise: 0 },
          ])
        }
        return jsonResponse([])
      }),
    )
    renderRoute(OWNER_ME, '/owner/s/people')
    await waitFor(() => expect(screen.getByTestId('people-moved-out')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('people-moved-out'))
    await waitFor(() => expect(screen.getByTestId('person-res-old')).toHaveTextContent('Suresh'))
    expect(screen.getByTestId('person-owes-res-old')).toHaveTextContent('500')
    expect(screen.queryByTestId('person-res-other')).not.toBeInTheDocument()
    expect(screen.queryByTestId('people-add')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('people-current'))
    expect(screen.getByTestId('people-add')).toBeInTheDocument()
  })

  test('Spends: the owner sees this month with the total and no-bill marked, then adds one', async () => {
    const thisMonth = isoDaysFromToday(0)
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method } = await reqInfo(input, init)
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (url.includes('/api/v1/expenses')) {
          return jsonResponse([
            { id: 'e-1', category: 'groceries', amount_paise: 200000, expense_date: thisMonth, bill_mode: 'has_bill', paid_from: 'owner_direct', voided_at: null },
            { id: 'e-2', category: 'water_tanker', amount_paise: 100000, expense_date: thisMonth, bill_mode: 'no_bill', paid_from: 'caretaker_cash', voided_at: null },
            { id: 'e-3', category: 'gas_lpg', amount_paise: 999900, expense_date: thisMonth, bill_mode: 'has_bill', paid_from: 'owner_direct', voided_at: '2026-12-01T00:00:00Z' },
            { id: 'e-4', category: 'gas_lpg', amount_paise: 700000, expense_date: '2020-01-05', bill_mode: 'has_bill', paid_from: 'owner_direct', voided_at: null },
          ])
        }
        if (url.includes('/api/v1/properties')) return jsonResponse([{ id: 'prop-1', name: 'Main PG' }])
        return jsonResponse([])
      }),
    )
    renderRoute(OWNER_ME, '/owner/s/spends')
    await waitFor(() => expect(screen.getByTestId('spends-total')).toHaveTextContent('3,000'))
    expect(screen.getByTestId('spend-no-bill-e-2')).toBeInTheDocument()
    expect(screen.queryByTestId('spend-no-bill-e-1')).not.toBeInTheDocument()
    expect(screen.queryByTestId('spend-e-3')).not.toBeInTheDocument() // voided
    expect(screen.queryByTestId('spend-e-4')).not.toBeInTheDocument() // another month
    fireEvent.click(screen.getByTestId('spends-add'))
    await waitFor(() => expect(screen.queryByTestId('spends')).not.toBeInTheDocument())
  })

  test("Today's account: the caretaker's cash, UPI and spends today, the cash in hand, and a WhatsApp summary", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method } = await reqInfo(input, init)
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (url.includes('/api/v1/payments')) {
          return jsonResponse([
            { method: 'cash', amount_paise: 500000, received_by: 'user-ct' },
            { method: 'upi', amount_paise: 300000, received_by: 'user-ct' },
            { method: 'cash', amount_paise: 999900, received_by: 'someone-else' },
          ])
        }
        if (url.includes('/api/v1/expenses')) return jsonResponse([{ paid_from: 'caretaker_cash', amount_paise: 50000, created_by: 'user-ct' }])
        if (url.includes('/api/v1/cash/ledger') || url.includes('/cash/')) {
          return jsonResponse({ user_id: 'user-ct', full_name: 'Ravi Kumar', in_hand_paise: 450000, entries: [] })
        }
        return jsonResponse([])
      }),
    )
    renderRoute(CARETAKER_ME, '/caretaker/s/today')
    await waitFor(() => expect(screen.getByTestId('close-day-cash')).toHaveTextContent('5,000'))
    expect(screen.getByTestId('close-day-upi')).toHaveTextContent('3,000')
    expect(screen.getByTestId('close-day-spent')).toHaveTextContent('500')
    expect(screen.getByTestId('close-day-in-hand')).toHaveTextContent('4,500')
    const href = decodeURIComponent(screen.getByTestId('close-day-send').getAttribute('href') ?? '')
    expect(href).toContain('Cash collected: ₹5,000 (1)')
    expect(href).toContain('Cash in hand to give you: ₹4,500')
  })

  test('Activity: the owner sees the latest changes by day, with who made them', async () => {
    const now = new Date().toISOString()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method } = await reqInfo(input, init)
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (url.includes('/api/v1/activity')) {
          return jsonResponse([
            { id: 7, at: now, actor_id: 'u', actor_name: 'Ravi', entity_type: 'payment', entity_id: 'p', action: 'insert', property_id: 'prop-1', summary: 'Recorded ₹8,500 cash from Arun' },
            { id: 6, at: now, actor_id: null, actor_name: null, entity_type: 'onboarding_request', entity_id: 'o', action: 'insert', property_id: 'prop-1', summary: 'New join request from Kiran' },
          ])
        }
        return jsonResponse([])
      }),
    )
    renderRoute(OWNER_ME, '/owner/s/activity')
    await waitFor(() => expect(screen.getByTestId('activity-7')).toHaveTextContent('Recorded ₹8,500 cash from Arun'))
    expect(screen.getByTestId('activity-7')).toHaveTextContent('Ravi')
    expect(screen.getByTestId('activity-6')).toHaveTextContent('Tenant')
    expect(screen.getByTestId('activity')).toHaveTextContent('Today')
  })

  test('Building rules: rent day and a late fee each day go in on the number pad', async () => {
    const calls: { method: string; url: string; body: unknown }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        const path = url.replace(/^.*\/api\/v1/, '')
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (method !== 'GET') {
          calls.push({ method, url: path, body: body ? JSON.parse(body) : null })
          return jsonResponse({ id: 'prop-1' })
        }
        if (path.startsWith('/properties/prop-1/bed-board')) return jsonResponse({ rooms: [] })
        if (path.startsWith('/properties/prop-1')) {
          return jsonResponse({
            id: 'prop-1', name: 'Main PG', upi_vpa: null, upi_payee_name: null, checkin_needs_owner: false,
            rent_due_day: 5, notice_deadline_day: 5, late_fee_mode: 'off', late_fee_paise: 0, late_fee_cap_paise: null,
            security_deposit_paise: 1000000, maintenance_charge_paise: 0, exit_deduction_paise: 0,
          })
        }
        if (path.startsWith('/properties')) return jsonResponse([{ id: 'prop-1', name: 'Main PG' }])
        return jsonResponse([])
      }),
    )
    renderRoute(OWNER_ME, '/owner/s/setup/b/prop-1')
    await waitFor(() => expect(screen.getByTestId('setup-rules-btn')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('setup-rules-btn'))
    expect(screen.getByTestId('rules-deposit')).toHaveTextContent('10,000')
    expect(screen.getByTestId('rules-late-fee')).toHaveTextContent('No')

    fireEvent.click(screen.getByTestId('rules-rent-day'))
    fireEvent.click(screen.getByTestId('rules-pad-backspace'))
    fireEvent.click(screen.getByTestId('rules-pad-3'))
    fireEvent.click(screen.getByTestId('rules-pad-0'))
    expect(screen.getByTestId('rules-save')).toBeDisabled() // day 30: past the 28th
    fireEvent.click(screen.getByTestId('rules-pad-backspace'))
    fireEvent.click(screen.getByTestId('rules-pad-backspace'))
    fireEvent.click(screen.getByTestId('rules-pad-1'))
    fireEvent.click(screen.getByTestId('rules-pad-0'))
    fireEvent.click(screen.getByTestId('rules-save'))
    await waitFor(() => expect(calls[0]).toEqual({ method: 'PATCH', url: '/properties/prop-1', body: { rent_due_day: 10 } }))

    await waitFor(() => expect(screen.getByTestId('setup-rules')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('rules-late-fee'))
    fireEvent.click(screen.getByTestId('rules-late-per_day'))
    for (const d of ['1', '0', '0']) fireEvent.click(screen.getByTestId(`rules-pad-${d}`))
    fireEvent.click(screen.getByTestId('rules-save'))
    await waitFor(() =>
      expect(calls[1]).toEqual({ method: 'PATCH', url: '/properties/prop-1', body: { late_fee_mode: 'per_day', late_fee_paise: 10000 } }),
    )
  })

  test('New people: a rent below the bed rent makes the caretaker ask the owner first', async () => {
    const calls: { method: string; url: string; body: unknown }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        const path = url.replace(/^.*\/api\/v1/, '')
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (method !== 'GET') {
          calls.push({ method, url: path, body: body ? JSON.parse(body) : null })
          return jsonResponse({ id: 'dr-1' })
        }
        if (path.startsWith('/onboarding-requests/req-1')) {
          return jsonResponse({
            id: 'req-1', property_id: 'prop-1', full_name: 'Suresh', owner_must_approve: false,
            suggested: { rent_paise: 850000, deposit_paise: 1700000, maintenance_charge_paise: 0, first_month_rent_paise: null },
          })
        }
        if (path.startsWith('/onboarding-requests')) return jsonResponse([{ id: 'req-1', full_name: 'Suresh', owner_must_approve: false }])
        if (url.includes('/bed-board')) {
          return jsonResponse({
            property: { id: 'prop-1', name: 'Main PG' },
            rooms: [{ id: 'r-1', label: '101', beds: [{ id: 'b-2', label: 'B', status: 'vacant', is_active: true, base_rent_paise: 850000, stay: null }] }],
          })
        }
        return jsonResponse([])
      }),
    )
    renderRoute(CARETAKER_ME, '/caretaker/s/waiting')
    await waitFor(() => expect(screen.getByTestId('waiting-person-req-1')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('waiting-person-req-1'))
    await waitFor(() => expect(screen.getByTestId('waiting-check-in')).not.toBeDisabled())
    fireEvent.click(screen.getByTestId('waiting-check-in'))
    await waitFor(() => expect(screen.getByTestId('pick-bed-b-2')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('pick-bed-b-2'))
    await waitFor(() => expect(screen.getByTestId('waiting-confirm')).toBeInTheDocument())

    fireEvent.click(screen.getByTestId('waiting-rent'))
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByTestId('waiting-pad-backspace'))
    for (const d of ['7', '0', '0', '0']) fireEvent.click(screen.getByTestId(`waiting-pad-${d}`))
    fireEvent.click(screen.getByTestId('waiting-edit-save'))
    expect(screen.getByTestId('waiting-rent')).toHaveTextContent('7,000')
    expect(screen.queryByTestId('waiting-confirm')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('waiting-ask-discount'))
    await waitFor(() =>
      expect(calls[0]).toEqual({
        method: 'POST',
        url: '/discount-requests',
        body: { bed_id: 'b-2', requested_rent_paise: 700000, reason: 'Asked from Simple Mode', onboarding_request_id: 'req-1' },
      }),
    )
  })

  test('New people: the owner lets in a short stay with its leave date, or says no to someone', async () => {
    const calls: { method: string; url: string; body: Record<string, unknown> | null }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        const path = url.replace(/^.*\/api\/v1/, '')
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (method !== 'GET') {
          calls.push({ method, url: path, body: body ? JSON.parse(body) : null })
          return jsonResponse({ resident_id: 'res-9', stay_id: 'st-9' })
        }
        if (path.startsWith('/onboarding-requests/req-1')) {
          return jsonResponse({
            id: 'req-1', property_id: 'prop-1', full_name: 'Suresh', owner_must_approve: false,
            suggested: { rent_paise: 50000, deposit_paise: 0, maintenance_charge_paise: 0, first_month_rent_paise: null },
          })
        }
        if (path.startsWith('/onboarding-requests')) return jsonResponse([{ id: 'req-1', full_name: 'Suresh', owner_must_approve: false }])
        if (url.includes('/bed-board')) {
          return jsonResponse({
            property: { id: 'prop-1', name: 'Main PG' },
            rooms: [{ id: 'r-1', label: '101', beds: [{ id: 'b-2', label: 'B', status: 'vacant', is_active: true, base_rent_paise: 850000, stay: null }] }],
          })
        }
        return jsonResponse([])
      }),
    )
    renderRoute(OWNER_ME, '/owner/s/waiting')
    await waitFor(() => expect(screen.getByTestId('waiting-person-req-1')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('waiting-person-req-1'))
    await waitFor(() => expect(screen.getByTestId('waiting-check-in')).not.toBeDisabled())
    fireEvent.click(screen.getByTestId('waiting-check-in'))
    await waitFor(() => expect(screen.getByTestId('pick-bed-b-2')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('pick-bed-b-2'))
    await waitFor(() => expect(screen.getByTestId('waiting-confirm')).toBeInTheDocument())

    fireEvent.click(screen.getByTestId('waiting-stay-short_term'))
    expect(screen.queryByTestId('waiting-confirm')).not.toBeInTheDocument() // no leave date yet
    fireEvent.click(screen.getByTestId('waiting-leave-date'))
    fireEvent.change(screen.getByTestId('waiting-date-input'), { target: { value: isoDaysFromToday(3) } })
    fireEvent.click(screen.getByTestId('waiting-edit-save'))
    await waitFor(() => expect(screen.getByTestId('waiting-confirm')).toBeInTheDocument())

    vi.useFakeTimers()
    fireEvent.pointerDown(screen.getByTestId('waiting-confirm'))
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    vi.useRealTimers()
    await waitFor(() => expect(calls[0]?.url).toBe('/onboarding-requests/req-1/approve'))
    expect(calls[0].body).toMatchObject({
      bed_id: 'b-2',
      stay_type: 'short_term',
      check_in_date: isoDaysFromToday(0),
      expected_vacate_date: isoDaysFromToday(3),
    })
  })

  test('New people: the owner says no with a hold, and it can be taken back for 5 seconds', async () => {
    const calls: { method: string; url: string; body: Record<string, unknown> | null }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        const path = url.replace(/^.*\/api\/v1/, '')
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (method !== 'GET') {
          calls.push({ method, url: path, body: body ? JSON.parse(body) : null })
          return jsonResponse({ id: 'req-1' })
        }
        if (path.startsWith('/onboarding-requests/req-1')) {
          return jsonResponse({ id: 'req-1', property_id: 'prop-1', full_name: 'Suresh', owner_must_approve: false })
        }
        if (path.startsWith('/onboarding-requests')) return jsonResponse([{ id: 'req-1', full_name: 'Suresh', owner_must_approve: false }])
        return jsonResponse([])
      }),
    )
    renderRoute(OWNER_ME, '/owner/s/waiting')
    await waitFor(() => expect(screen.getByTestId('waiting-person-req-1')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('waiting-person-req-1'))
    await waitFor(() => expect(screen.getByTestId('waiting-say-no')).not.toBeDisabled())
    vi.useFakeTimers()
    fireEvent.pointerDown(screen.getByTestId('waiting-say-no'))
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    vi.useRealTimers()
    await waitFor(() =>
      expect(calls[0]).toEqual({ method: 'POST', url: '/onboarding-requests/req-1/reject', body: { note: 'Owner said no' } }),
    )
  })

  test('Rooms: change a floor, add a bed with its rent, and take a free bed out of use; a used bed stays', async () => {
    const calls: { method: string; url: string; body: unknown }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        const path = url.replace(/^.*\/api\/v1/, '')
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (method !== 'GET') {
          calls.push({ method, url: path, body: body ? JSON.parse(body) : null })
          return jsonResponse({ id: 'x' })
        }
        if (path.startsWith('/properties/prop-1/bed-board')) {
          return jsonResponse({
            property: { id: 'prop-1', name: 'Main PG' },
            rooms: [
              {
                id: 'r-1', label: '101', floor: 1, is_ac: false,
                beds: [
                  { id: 'b-1', label: 'A', status: 'occupied', is_active: true, base_rent_paise: 850000, stay: { id: 'st-1', resident: { id: 'res-1', full_name: 'Arun' } } },
                  { id: 'b-2', label: 'B', status: 'vacant', is_active: true, base_rent_paise: 850000, stay: null },
                ],
              },
            ],
          })
        }
        if (path.startsWith('/properties/prop-1')) {
          return jsonResponse({ id: 'prop-1', name: 'Main PG', upi_vpa: null, checkin_needs_owner: false, is_active: true })
        }
        if (path.startsWith('/properties')) return jsonResponse([{ id: 'prop-1', name: 'Main PG' }])
        return jsonResponse([])
      }),
    )
    renderRoute(OWNER_ME, '/owner/s/setup/b/prop-1')
    await waitFor(() => expect(screen.getByTestId('setup-room-101')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('setup-room-101'))

    fireEvent.click(screen.getByTestId('room-floor-btn'))
    fireEvent.click(screen.getByTestId('room-pad-backspace'))
    fireEvent.click(screen.getByTestId('room-pad-2'))
    fireEvent.click(screen.getByTestId('room-save'))
    await waitFor(() => expect(calls[0]).toEqual({ method: 'PATCH', url: '/rooms/r-1', body: { floor: 2 } }))

    await waitFor(() => expect(screen.getByTestId('room-add-bed')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('room-add-bed'))
    expect(screen.getByTestId('room-text')).toHaveValue('C')
    fireEvent.click(screen.getByTestId('room-save'))
    expect(screen.getByTestId('new-bed-rent-step')).toHaveTextContent('8,500')
    fireEvent.click(screen.getByTestId('room-save'))
    await waitFor(() =>
      expect(calls[1]).toEqual({ method: 'POST', url: '/rooms/r-1/beds', body: { label: 'C', base_rent_paise: 850000 } }),
    )

    await waitFor(() => expect(screen.getByTestId('room-bed-A')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('room-bed-A'))
    expect(screen.getByTestId('bed-off')).toBeDisabled()
    fireEvent.click(screen.getByTestId('room-back'))
    fireEvent.click(screen.getByTestId('room-bed-B'))
    fireEvent.click(screen.getByTestId('bed-off'))
    await waitFor(() => expect(calls[2]).toEqual({ method: 'PATCH', url: '/beds/b-2', body: { is_active: false } }))
  })

  test('Building details: area, rent per day and closing the building each save', async () => {
    const calls: { method: string; url: string; body: unknown }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        const path = url.replace(/^.*\/api\/v1/, '')
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (method !== 'GET') {
          calls.push({ method, url: path, body: body ? JSON.parse(body) : null })
          return jsonResponse({ id: 'prop-1' })
        }
        if (path.startsWith('/properties/prop-1/bed-board')) return jsonResponse({ rooms: [] })
        if (path.startsWith('/properties/prop-1')) {
          return jsonResponse({
            id: 'prop-1', name: 'Main PG', locality: null, address: null, short_term_daily_rate_paise: null,
            fallback_upi_id: null, bank_details: null, house_rules: 'No smoking', upi_vpa: null, checkin_needs_owner: false, is_active: true,
          })
        }
        if (path.startsWith('/properties')) return jsonResponse([{ id: 'prop-1', name: 'Main PG' }])
        return jsonResponse([])
      }),
    )
    renderRoute(OWNER_ME, '/owner/s/setup/b/prop-1')
    await waitFor(() => expect(screen.getByTestId('setup-details-btn')).toHaveTextContent('Main PG'))
    fireEvent.click(screen.getByTestId('setup-details-btn'))
    expect(screen.getByTestId('building-house_rules')).toHaveTextContent('No smoking')
    expect(screen.getByTestId('building-poster')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('building-locality'))
    fireEvent.change(screen.getByTestId('building-text'), { target: { value: ' Koramangala ' } })
    fireEvent.click(screen.getByTestId('building-save'))
    await waitFor(() => expect(calls[0]).toEqual({ method: 'PATCH', url: '/properties/prop-1', body: { locality: 'Koramangala' } }))

    await waitFor(() => expect(screen.getByTestId('building-daily-rate')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('building-daily-rate'))
    for (const d of ['5', '0', '0']) fireEvent.click(screen.getByTestId(`building-pad-${d}`))
    fireEvent.click(screen.getByTestId('building-save'))
    await waitFor(() =>
      expect(calls[1]).toEqual({ method: 'PATCH', url: '/properties/prop-1', body: { short_term_daily_rate_paise: 50000 } }),
    )

    await waitFor(() => expect(screen.getByTestId('building-close')).toBeInTheDocument())
    vi.useFakeTimers()
    fireEvent.pointerDown(screen.getByTestId('building-close'))
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    vi.useRealTimers()
    await waitFor(() => expect(calls[2]).toEqual({ method: 'PATCH', url: '/properties/prop-1', body: { is_active: false } }))
  })

  test("Caretakers: the owner changes a caretaker's name and buildings and sees their cash", async () => {
    const calls: { method: string; url: string; body: unknown }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        const path = url.replace(/^.*\/api\/v1/, '')
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (method !== 'GET') {
          calls.push({ method, url: path, body: body ? JSON.parse(body) : null })
          return jsonResponse({ user_id: 'user-ct', full_name: 'Ravi K', phone: '9000000002', role: 'caretaker', assigned_property_ids: ['prop-1'], is_active: true })
        }
        if (path.startsWith('/staff')) {
          return jsonResponse([
            { user_id: 'user-ct', full_name: 'Ravi Kumar', phone: '9000000002', role: 'caretaker', assigned_property_ids: ['prop-1'], is_active: true },
          ])
        }
        if (path.startsWith('/cash/ledger')) {
          return jsonResponse({
            in_hand_paise: 450000,
            entries: [{ id: 'p-1', type: 'payment', description: 'Rent from Arun', amount_paise: 450000, entry_at: new Date().toISOString(), voided: false }],
          })
        }
        if (path.startsWith('/properties')) {
          return jsonResponse([
            { id: 'prop-1', name: 'Main PG' },
            { id: 'prop-2', name: 'Second PG' },
          ])
        }
        return jsonResponse([])
      }),
    )
    renderRoute(OWNER_ME, '/owner/s/setup/staff')
    await waitFor(() => expect(screen.getByTestId('staff-user-ct')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('staff-user-ct'))

    fireEvent.click(screen.getByTestId('staff-edit-name'))
    fireEvent.change(screen.getByTestId('staff-name'), { target: { value: 'Ravi K' } })
    fireEvent.click(screen.getByTestId('staff-edit-save'))
    await waitFor(() => expect(calls[0]).toEqual({ method: 'PATCH', url: '/staff/user-ct', body: { full_name: 'Ravi K' } }))

    await waitFor(() => expect(screen.getByTestId('staff-edit-name')).toHaveTextContent('Ravi K'))
    fireEvent.click(screen.getByTestId('staff-edit-buildings'))
    expect(screen.getByTestId('staff-building-prop-1')).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByTestId('staff-building-prop-2'))
    fireEvent.click(screen.getByTestId('staff-edit-save'))
    await waitFor(() =>
      expect(calls[1]).toEqual({ method: 'PATCH', url: '/staff/user-ct', body: { assigned_property_ids: ['prop-1', 'prop-2'] } }),
    )

    await waitFor(() => expect(screen.getByTestId('staff-cash')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('staff-cash'))
    await waitFor(() => expect(screen.getByTestId('staff-cash-in-hand')).toHaveTextContent('4,500'))
    expect(screen.getByTestId('my-cash-entries')).toHaveTextContent('Rent from Arun')
  })

  test('Tenant details: the owner fixes the day a past tenant moved out', async () => {
    const calls: { method: string; url: string; body: unknown }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        const path = url.replace(/^.*\/api\/v1/, '')
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (method !== 'GET') {
          calls.push({ method, url: path, body: body ? JSON.parse(body) : null })
          return jsonResponse({ id: 'x' })
        }
        if (path.startsWith('/residents/res-8/ledger')) {
          return jsonResponse({ resident_id: 'res-8', full_name: 'Suresh', outstanding_paise: 0, late_fees: [], whatsapp_url: null, pay_to: null, entries: [] })
        }
        if (path.startsWith('/residents/res-8')) {
          return jsonResponse({
            id: 'res-8', full_name: 'Suresh', phone: '9000000008', selfie_url: null, id_doc_url: null,
            police_verification_status: 'pending', food_preference: null, vehicle_number: null, current_stay: null,
            past_stays: [{ id: 'stay-8', room_label: '101', bed_label: 'A', status: 'vacated', check_in_date: '2026-01-01', actual_vacate_date: '2026-10-31', settled: true }],
          })
        }
        return jsonResponse([])
      }),
    )
    renderRoute(OWNER_ME, '/owner/s/tenant/res-8')
    await waitFor(() => expect(screen.getByTestId('tenant-details-btn')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('tenant-details-btn'))
    await waitFor(() => expect(screen.getByTestId('details-left-btn')).toHaveTextContent('31'))
    expect(screen.queryByTestId('details-rent-btn')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('details-left-btn'))
    expect(screen.getByTestId('details-left-input')).toHaveAttribute('min', '2026-01-01')
    fireEvent.change(screen.getByTestId('details-left-input'), { target: { value: '2026-10-25' } })
    fireEvent.click(screen.getByTestId('details-left-save'))
    await waitFor(() => expect(calls[0]).toEqual({ method: 'PATCH', url: '/stays/stay-8', body: { actual_vacate_date: '2026-10-25' } }))
  })

  test('Account: the owner changes their name, the message language and turns on the app lock', async () => {
    const calls: { method: string; url: string; body: unknown }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        const path = url.replace(/^.*\/api\/v1/, '')
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (method !== 'GET') {
          calls.push({ method, url: path, body: body ? JSON.parse(body) : null })
          if (path === '/auth/totp/setup') return jsonResponse({ secret: 'SECRET123', otpauth_url: 'otpauth://totp/x' })
          if (path === '/auth/totp/enable') return jsonResponse({ recovery_codes: ['aaaa-1111', 'bbbb-2222'] })
          if (path === '/me') return jsonResponse({ ...OWNER_ME, full_name: 'Meera N' })
          return jsonResponse({ id: 'org-1', name: 'Demo PGs', gstin: null, whatsapp_language: 'kn', receipt_footer: null })
        }
        if (path.startsWith('/organization')) {
          return jsonResponse({ id: 'org-1', name: 'Demo PGs', gstin: null, whatsapp_language: 'en', receipt_footer: null, created_at: '' })
        }
        if (path.startsWith('/auth/totp')) return jsonResponse({ enabled: false, enabled_at: null, recovery_codes_left: 0 })
        return jsonResponse([])
      }),
    )
    renderRoute(OWNER_ME, '/owner/s/account')
    await waitFor(() => expect(screen.getByTestId('account-my-name')).toHaveTextContent('Meera Nair'))
    await waitFor(() => expect(screen.getByTestId('account-business-name')).toHaveTextContent('Demo PGs'))

    fireEvent.click(screen.getByTestId('account-my-name'))
    fireEvent.change(screen.getByTestId('account-text'), { target: { value: 'Meera N' } })
    fireEvent.click(screen.getByTestId('account-save'))
    await waitFor(() => expect(calls[0]).toEqual({ method: 'PATCH', url: '/me', body: { full_name: 'Meera N' } }))

    await waitFor(() => expect(screen.getByTestId('account-gstin')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('account-gstin'))
    fireEvent.change(screen.getByTestId('account-text'), { target: { value: '29abc' } })
    expect(screen.getByTestId('account-save')).toBeDisabled()
    fireEvent.click(screen.getByTestId('account-back'))

    fireEvent.click(screen.getByTestId('account-message-language'))
    fireEvent.click(screen.getByTestId('account-lang-kn'))
    await waitFor(() => expect(calls[1]).toEqual({ method: 'PATCH', url: '/organization', body: { whatsapp_language: 'kn' } }))

    await waitFor(() => expect(screen.getByTestId('account-lock')).toBeInTheDocument())
    fireEvent.click(screen.getByTestId('account-lock'))
    await waitFor(() => expect(screen.getByTestId('account-lock-secret')).toHaveTextContent('SECRET123'))
    for (const d of '123456') fireEvent.click(screen.getByTestId(`code-pad-${d}`))
    fireEvent.click(screen.getByTestId('account-lock-on'))
    await waitFor(() => expect(screen.getByTestId('account-lock-codes')).toHaveTextContent('aaaa-1111'))
    expect(calls[3]).toEqual({ method: 'POST', url: '/auth/totp/enable', body: { code: '123456' } })
  })

  test('Account: a caretaker has their name and password but no business details', async () => {
    const calls: { method: string; url: string; body: unknown }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const { url, method, body } = await reqInfo(input, init)
        const path = url.replace(/^.*\/api\/v1/, '')
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (method !== 'GET') {
          calls.push({ method, url: path, body: body ? JSON.parse(body) : null })
          return new Response(null, { status: 204 })
        }
        if (path.startsWith('/auth/totp')) return jsonResponse({ enabled: false, enabled_at: null, recovery_codes_left: 0 })
        return jsonResponse([])
      }),
    )
    renderRoute(CARETAKER_ME, '/caretaker/s/account')
    await waitFor(() => expect(screen.getByTestId('account-my-name')).toHaveTextContent('Ravi Kumar'))
    expect(screen.queryByTestId('account-business-name')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('account-change-password'))
    fireEvent.change(screen.getByTestId('account-old-password'), { target: { value: 'old-pass' } })
    fireEvent.change(screen.getByTestId('account-new-password'), { target: { value: 'short' } })
    expect(screen.getByTestId('account-password-save')).toBeDisabled()
    fireEvent.change(screen.getByTestId('account-new-password'), { target: { value: 'long-enough-1' } })
    fireEvent.click(screen.getByTestId('account-password-save'))
    await waitFor(() =>
      expect(calls[0]).toEqual({
        method: 'POST',
        url: '/auth/change-password',
        body: { current_password: 'old-pass', new_password: 'long-enough-1' },
      }),
    )
  })
})
