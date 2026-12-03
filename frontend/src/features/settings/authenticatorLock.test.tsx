import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ToastProvider } from '@/components/Toast'
import { AuthProvider } from '@/features/auth/AuthContext'
import { ORG_STORAGE_KEY, TOKEN_STORAGE_KEY } from '@/features/auth/session'
import { AuthenticatorLockCard } from './AuthenticatorLockCard'

const toDataURL = vi.hoisted(() => vi.fn(async () => 'data:image/png;base64,AAAA'))
vi.mock('qrcode', () => ({ default: { toDataURL } }))

const CODES = ['AAAAA-BBBBB', 'CCCCC-DDDDD', 'EEEEE-FFFFF', 'GGGGG-HHHHH', 'JJJJJ-KKKKK', 'MMMMM-NNNNN', 'PPPPP-QQQQQ', 'RRRRR-SSSSS']
const OTPAUTH = 'otpauth://totp/PG%20CRM:9000000001?secret=JBSWY3DPEHPK3PXP&issuer=PG%20CRM'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function mockServer(initiallyOn: boolean) {
  const state = { on: initiallyOn, posts: [] as { path: string; body: unknown }[] }
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const req = input as Request
    const path = new URL(req.url).pathname
    if (path.endsWith('/auth/totp') && req.method === 'GET') {
      return jsonResponse({
        enabled: state.on,
        enabled_at: state.on ? '2026-12-03T06:30:00Z' : null,
        recovery_codes_left: state.on ? 8 : 0,
      })
    }
    if (req.method === 'POST') {
      const text = await req.clone().text()
      const body = text ? JSON.parse(text) : null
      state.posts.push({ path, body })
      if (path.endsWith('/totp/setup')) return jsonResponse({ secret: 'JBSWY3DPEHPK3PXP', otpauth_url: OTPAUTH })
      const code = (body as { code: string }).code
      if (code !== '654321') {
        return jsonResponse({ error: { code: 'totp_invalid', message: "That code doesn't match." } }, 422)
      }
      if (path.endsWith('/totp/enable')) {
        state.on = true
        return jsonResponse({ recovery_codes: CODES })
      }
      if (path.endsWith('/totp/disable')) {
        state.on = false
        return new Response(null, { status: 204 })
      }
    }
    return jsonResponse({})
  })
  return state
}

function renderCard() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter>
          <AuthProvider>
            <AuthenticatorLockCard />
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
      full_name: 'Owner',
      memberships: [{ org_id: 'org-1', organization_name: 'Demo PGs', role: 'owner', assigned_property_ids: [] }],
    }),
  )
  window.localStorage.setItem(ORG_STORAGE_KEY, 'org-1')
  toDataURL.mockClear()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('Authenticator lock in Settings', () => {
  test('set up: scan the QR, confirm a code, then see the recovery codes once', async () => {
    const state = mockServer(false)
    renderCard()
    fireEvent.click(await screen.findByRole('button', { name: /Set up authenticator lock/ }))

    expect(await screen.findByAltText('QR code for the authenticator app')).toBeInTheDocument()
    expect(toDataURL).toHaveBeenCalledWith(OTPAUTH, expect.anything())
    expect(screen.getByTestId('totp-secret').textContent).toBe('JBSWY3DPEHPK3PXP')

    const input = screen.getByLabelText('6-digit code from the app')
    fireEvent.change(input, { target: { value: '111111' } })
    fireEvent.click(screen.getByRole('button', { name: 'Turn on lock' }))
    expect(await screen.findByText("That code doesn't match.")).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('6-digit code from the app'), { target: { value: '654 321' } })
    fireEvent.click(screen.getByRole('button', { name: 'Turn on lock' }))

    const codes = await screen.findByRole('region', { name: 'Recovery codes' })
    expect(within(codes).getAllByRole('listitem')).toHaveLength(8)
    expect(codes.textContent).toContain('AAAAA-BBBBB')
    expect(state.posts.at(-1)).toEqual({ path: '/api/v1/auth/totp/enable', body: { code: '654321' } })

    fireEvent.click(screen.getByRole('button', { name: 'I have written them down' }))
    expect(screen.queryByRole('region', { name: 'Recovery codes' })).not.toBeInTheDocument()
    expect(await screen.findByText(/8 of 8 recovery codes left/)).toBeInTheDocument()
  })

  test('a short code is not sent', async () => {
    const state = mockServer(false)
    renderCard()
    fireEvent.click(await screen.findByRole('button', { name: /Set up authenticator lock/ }))
    await screen.findByAltText('QR code for the authenticator app')
    fireEvent.change(screen.getByLabelText('6-digit code from the app'), { target: { value: '12' } })
    fireEvent.click(screen.getByRole('button', { name: 'Turn on lock' }))
    expect(await screen.findByText('Enter the 6-digit code from the app.')).toBeInTheDocument()
    expect(state.posts.map((p) => p.path)).toEqual(['/api/v1/auth/totp/setup'])
  })

  test('turning it off needs a current code', async () => {
    const state = mockServer(true)
    renderCard()
    fireEvent.click(await screen.findByRole('button', { name: 'Turn off lock' }))
    fireEvent.change(screen.getByLabelText('6-digit code from the app'), { target: { value: '654321' } })
    fireEvent.click(screen.getByRole('button', { name: 'Turn off' }))
    expect(await screen.findByRole('button', { name: /Set up authenticator lock/ })).toBeInTheDocument()
    expect(state.posts).toEqual([{ path: '/api/v1/auth/totp/disable', body: { code: '654321' } }])
  })
})
