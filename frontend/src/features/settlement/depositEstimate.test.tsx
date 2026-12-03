import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ToastProvider } from '@/components/Toast'
import { AuthProvider } from '@/features/auth/AuthContext'
import { ORG_STORAGE_KEY, TOKEN_STORAGE_KEY } from '@/features/auth/session'
import { DepositEstimateCard } from './DepositEstimateCard'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function estimate(damage: number) {
  return {
    deposit_held_paise: 2000000,
    exit_deduction_paise: 150000,
    pending_dues_paise: 0,
    suggested_net_refund_paise: 1850000,
    rent_to_come_paise: 1000000,
    damage_paise: damage,
    estimated_refund_paise: 850000 - damage,
    refund_if_rent_paid_paise: 1850000 - damage,
    estimate_whatsapp_url: `https://wa.me/919111111111?text=estimate-${damage}`,
  }
}

const requests: URL[] = []

function mockApi() {
  requests.length = 0
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = new URL((input as Request).url)
    if (url.pathname.endsWith('/settlement-preview')) {
      requests.push(url)
      return jsonResponse(estimate(Number(url.searchParams.get('damage_paise') ?? 0)))
    }
    return jsonResponse({})
  })
}

function renderCard() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter>
          <AuthProvider>
            <DepositEstimateCard stayId="stay-1" />
          </AuthProvider>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  window.localStorage.clear()
  window.localStorage.setItem(TOKEN_STORAGE_KEY, 'owner-jwt')
  window.localStorage.setItem(
    'pgcrm_me',
    JSON.stringify({
      id: 'user-1',
      phone: '9000000001',
      full_name: 'Demo',
      memberships: [{ org_id: 'org-1', organization_name: 'Demo PGs', role: 'owner', assigned_property_ids: [] }],
    }),
  )
  window.localStorage.setItem(ORG_STORAGE_KEY, 'org-1')
  mockApi()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('Deposit return estimate', () => {
  test('shows the API numbers and links the WhatsApp message', async () => {
    renderCard()
    const card = await screen.findByLabelText('Deposit return estimate')
    await waitFor(() => expect(card.textContent).toContain('They get back'))
    expect(card.textContent).toContain('₹20,000')
    expect(card.textContent).toContain('₹1,500')
    expect(card.textContent).toContain('Rent still to come')
    expect(card.textContent).toContain('₹8,500')
    expect(card.textContent).toContain('₹18,500')
    expect(card.textContent).not.toContain('Rent not paid yet')
    const link = screen.getByRole('link', { name: /Send estimate on WhatsApp/ })
    expect(link.getAttribute('href')).toBe('https://wa.me/919111111111?text=estimate-0')
  })

  test('damage is sent in paise with its note and the estimate updates', async () => {
    renderCard()
    await screen.findByText('They get back')
    fireEvent.change(screen.getByLabelText('Damage (optional)'), { target: { value: '500' } })
    fireEvent.change(screen.getByLabelText('What is damaged'), { target: { value: '  Broken chair ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Update estimate' }))

    await waitFor(() => expect(screen.getByText('Damage (Broken chair)')).toBeTruthy())
    const last = requests.at(-1)!
    expect(last.searchParams.get('damage_paise')).toBe('50000')
    expect(last.searchParams.get('damage_note')).toBe('Broken chair')
    expect(screen.getByRole('link', { name: /Send estimate on WhatsApp/ }).getAttribute('href')).toContain(
      'estimate-50000',
    )
  })

  test('a bad damage amount is not sent', async () => {
    renderCard()
    await screen.findByText('They get back')
    fireEvent.change(screen.getByLabelText('Damage (optional)'), { target: { value: '5x' } })
    fireEvent.click(screen.getByRole('button', { name: 'Update estimate' }))
    expect(await screen.findByText('Enter a valid amount.')).toBeTruthy()
    expect(requests.every((u) => u.searchParams.get('damage_paise') === '0')).toBe(true)
  })

  test('shows what they will owe when the estimate is negative', async () => {
    renderCard()
    await screen.findByText('They get back')
    fireEvent.change(screen.getByLabelText('Damage (optional)'), { target: { value: '10000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Update estimate' }))
    expect(await screen.findByText('They will still owe')).toBeTruthy()
    expect(screen.getByLabelText('Deposit return estimate').textContent).toContain('₹1,500')
  })
})
