import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ToastProvider } from '@/components/Toast'
import { AuthProvider } from '@/features/auth/AuthContext'
import { ORG_STORAGE_KEY, TOKEN_STORAGE_KEY } from '@/features/auth/session'
import { applyAppearance, loadAppearance, TEXT_SIZE_STORAGE_KEY } from '@/features/settings/appearance'
import { isUserBusy, reloadWhenAway } from '@/offline/safeReload'
import { AppRouter } from '@/routes/AppRouter'
import { deskItems } from './deskItems'
import type { BoardBedWithRoom } from './useBoards'

const NOW = new Date('2026-11-29T06:00:00Z') // 11:30 IST

function bed(label: string, stay: Partial<NonNullable<BoardBedWithRoom['stay']>> | null, over: Partial<BoardBedWithRoom> = {}): BoardBedWithRoom {
  return {
    id: `b-${label}`, label, status: 'occupied', base_rent_paise: 600000, is_active: true, roomLabel: '101',
    propertyId: 'p1', propertyName: 'Sunrise HSR',
    stay: stay && {
      id: `s-${label}`, stay_type: 'monthly', status: 'active', rent_paise: 600000, check_in_date: '2026-10-01',
      expected_vacate_date: null, resident: { id: `r-${label}`, full_name: `Person ${label}` }, ...stay,
    },
    ...over,
  } as BoardBedWithRoom
}

describe('Today at the desk', () => {
  test('lists arrivals due today or late, and move-outs due today or overdue; nothing else', () => {
    const items = deskItems(
      [
        bed('A', { status: 'reserved', check_in_date: '2026-11-29' }),
        bed('B', { status: 'reserved', check_in_date: '2026-11-27' }),
        bed('C', { status: 'reserved', check_in_date: '2026-11-30' }), // tomorrow
        bed('D', { status: 'on_notice', expected_vacate_date: '2026-11-29' }),
        bed('E', { status: 'on_notice', expected_vacate_date: '2026-11-26' }),
        bed('F', { status: 'on_notice', expected_vacate_date: '2026-12-31' }),
        bed('G', { status: 'active' }),
        bed('H', { status: 'reserved', check_in_date: '2026-11-29' }, { is_active: false }),
        bed('I', null),
      ],
      NOW,
    )
    expect(items.map((i) => `${i.kind}:${i.bed.label}:${i.late}`)).toEqual([
      'arrival:B:2',
      'arrival:A:0',
      'departure:E:3',
      'departure:D:0',
    ])
  })
})

describe('Update reload waits for the user', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  test('busy while a sheet is open, a field is focused or a form has unsaved input', () => {
    expect(isUserBusy(document, '/caretaker')).toBe(false)

    document.body.innerHTML = '<div role="dialog" aria-modal="true"></div>'
    expect(isUserBusy(document, '/caretaker')).toBe(true)

    document.body.innerHTML = '<form><input id="n" value="" /></form>'
    const input = document.getElementById('n') as HTMLInputElement
    expect(isUserBusy(document, '/caretaker')).toBe(false)
    input.value = 'half typed'
    expect(isUserBusy(document, '/caretaker')).toBe(true)

    document.body.innerHTML = ''
    expect(isUserBusy(document, '/owner/properties/new')).toBe(true)
  })

  test('never reloads in front of the user; applies when they leave the app with nothing unsaved', () => {
    const reload = vi.fn()
    let busy = true
    const setHidden = (hidden: boolean) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') })
      document.dispatchEvent(new Event('visibilitychange'))
    }
    const stop = reloadWhenAway(reload, { busy: () => busy })
    expect(reload).not.toHaveBeenCalled()

    setHidden(true) // switched to the bank app mid-payment: keep the form
    expect(reload).not.toHaveBeenCalled()
    setHidden(false)

    busy = false
    setHidden(true)
    expect(reload).toHaveBeenCalledTimes(1)
    setHidden(false)
    setHidden(true)
    expect(reload).toHaveBeenCalledTimes(1) // only once
    stop()
  })
})

describe('Large text', () => {
  beforeEach(() => localStorage.clear())

  test('is off by default and sets data-text="large" when chosen', () => {
    expect(loadAppearance().textSize).toBe('normal')
    localStorage.setItem(TEXT_SIZE_STORAGE_KEY, 'large')
    const prefs = loadAppearance()
    applyAppearance(prefs)
    expect(document.documentElement.dataset.text).toBe('large')
    applyAppearance({ ...prefs, textSize: 'normal' })
    expect(document.documentElement.dataset.text).toBeUndefined()
  })

  test('blocked storage falls back to defaults instead of crashing before the first render', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    expect(loadAppearance()).toMatchObject({ theme: 'system', textSize: 'normal' })
    vi.restoreAllMocks()
  })
})

describe('Close the day', () => {
  const CT = {
    id: 'u-ct', phone: '9000000002', full_name: 'Ravi Kumar',
    memberships: [{ org_id: 'org-1', organization_name: 'Demo PGs', role: 'caretaker', assigned_property_ids: ['p1'] }],
  }
  const pay = (id: string, method: string, amount: number, by = 'u-ct') => ({
    id, property_id: 'p1', resident_id: 'r', resident_name: `Resident ${id}`, invoice_id: null, amount_paise: amount,
    method, utr_number: null, status: method === 'cash' ? 'recorded' : 'provisional', received_by: by,
    received_by_name: 'x', received_at: '2026-11-29T05:00:00Z', notes: null, verified_at: null, flag_reason: null,
    voided_at: null, void_reason: null, public_token: 't', receipt_url: 'u', whatsapp_url: 'w',
  })

  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt')
    localStorage.setItem('pgcrm_me', JSON.stringify(CT))
    localStorage.setItem(ORG_STORAGE_KEY, 'org-1')
  })
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  test("shows only the caretaker's own entries and the cash to hand to the owner", async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const path = new URL((input as Request).url).pathname
      const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { 'Content-Type': 'application/json' } })
      if (path.endsWith('/payments')) return json([pay('1', 'cash', 600000), pay('2', 'upi', 450000), pay('3', 'cash', 999900, 'someone-else')])
      if (path.endsWith('/expenses')) {
        return json([
          { id: 'e1', category: 'water_tanker', amount_paise: 120000, paid_from: 'caretaker_cash', created_by: 'u-ct', vendor_name: 'Tanker', bill_mode: 'no_bill' },
        ])
      }
      if (path.endsWith('/cash/ledger')) return json({ user_id: 'u-ct', full_name: 'Ravi', in_hand_paise: 1080000, entries: [] })
      return json([])
    })
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <MemoryRouter initialEntries={['/caretaker/day-close']}>
            <AuthProvider>
              <AppRouter />
            </AuthProvider>
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    )

    const handOver = await screen.findByLabelText('Cash to hand over')
    expect(await within(handOver).findByText('₹10,800')).toBeInTheDocument()
    const totals = screen.getByLabelText("Today's totals")
    expect(within(totals).getByText('₹6,000')).toBeInTheDocument()
    expect(within(totals).getByText('₹4,500')).toBeInTheDocument()
    expect(within(totals).getByText('₹1,200')).toBeInTheDocument()
    const entries = screen.getByLabelText("Today's entries")
    expect(await within(entries).findByText('Resident 1')).toBeInTheDocument()
    expect(within(entries).queryByText('Resident 3')).not.toBeInTheDocument()
    const share = within(handOver).getByRole('link', { name: /Send summary on WhatsApp/ })
    expect(decodeURIComponent(share.getAttribute('href') ?? '')).toContain('Cash in hand to give you: ₹10,800')
  })
})

describe('Settings > App version', () => {
  test('shows the build and reports the result of a manual update check', async () => {
    const { AppVersionCard } = await import('@/features/settings/AppVersionCard')
    const { setSwRegistration } = await import('@/offline/appVersion')
    const { fireEvent } = await import('@testing-library/react')
    const reg = { update: vi.fn(async () => {}), installing: null, waiting: null } as unknown as ServiceWorkerRegistration
    setSwRegistration(reg)
    render(<AppVersionCard installed />)
    const card = screen.getByLabelText('App version')
    expect(within(card).getByText(/Build \w+ · installed app/)).toBeInTheDocument()
    fireEvent.click(within(card).getByRole('button', { name: 'Check for updates' }))
    expect(await within(card).findByText("You're on the latest version.")).toBeInTheDocument()
    expect(reg.update).toHaveBeenCalledTimes(1)
    setSwRegistration(undefined)
    cleanup()
  })
})
