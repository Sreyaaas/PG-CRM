import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ToastProvider } from '@/components/Toast'
import { AppRouter } from '@/routes/AppRouter'
import { AuthProvider } from './AuthContext'
import { TOKEN_STORAGE_KEY } from './session'

const TOKEN = {
  access_token: 'owner-jwt',
  token_type: 'bearer',
  expires_in: 43200,
  me: {
    id: 'user-owner',
    phone: '9000000001',
    full_name: 'Owner',
    memberships: [{ org_id: 'org-1', organization_name: 'Demo PGs', role: 'owner', assigned_property_ids: [] }],
  },
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function lockError(code: 'totp_required' | 'totp_invalid', message: string) {
  return jsonResponse({ error: { code, message } }, 401)
}

/** The fake server: password right, then the account wants `good` as its code (or `recovery`). */
function mockServer(good = '123456', recovery = 'ABCDE-FGHJK') {
  const bodies: Record<string, unknown>[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const req = input as Request
    if (req.url.endsWith('/auth/login')) {
      const body = (await req.clone().json()) as Record<string, unknown>
      bodies.push(body)
      if (body.recovery_code === recovery) return jsonResponse(TOKEN)
      if (body.recovery_code) return lockError('totp_invalid', 'That recovery code is wrong or already used.')
      if (!body.totp_code) return lockError('totp_required', 'Enter the 6-digit code from your authenticator app.')
      if (body.totp_code === good) return jsonResponse(TOKEN)
      return lockError('totp_invalid', 'Wrong or expired code. Wait for a new code in the app and try again.')
    }
    return jsonResponse([])
  })
  return bodies
}

function renderLogin() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/login']}>
          <AuthProvider>
            <AppRouter />
          </AuthProvider>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

async function passwordStep() {
  renderLogin()
  fireEvent.change(screen.getByLabelText(/mobile number/i), { target: { value: '9000000001' } })
  fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'devpass123' } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  return screen.findByLabelText('6-digit code')
}

beforeEach(() => window.localStorage.clear())
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('Login with the authenticator lock', () => {
  test('asks for the code after the password, then signs in with it', async () => {
    const bodies = mockServer()
    const input = await passwordStep()
    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull()

    fireEvent.change(input, { target: { value: '123 456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Unlock and sign in' }))

    expect(await screen.findByRole('navigation', { name: 'Owner bottom navigation' })).toBeInTheDocument()
    expect(bodies.at(-1)).toMatchObject({
      phone: '9000000001',
      password: 'devpass123',
      totp_code: '123456',
      recovery_code: null,
    })
  })

  test('a wrong code shows the error and stays on the code step', async () => {
    mockServer()
    const input = await passwordStep()
    fireEvent.change(input, { target: { value: '000000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Unlock and sign in' }))
    expect(await screen.findByText(/Wrong or expired code/)).toBeInTheDocument()
    expect(screen.getByLabelText('6-digit code')).toHaveValue('')
    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull()
  })

  test('a short code is caught before sending', async () => {
    const bodies = mockServer()
    const input = await passwordStep()
    const sent = bodies.length
    fireEvent.change(input, { target: { value: '12' } })
    fireEvent.click(screen.getByRole('button', { name: 'Unlock and sign in' }))
    expect(await screen.findByText('Enter the 6-digit code from your authenticator app.')).toBeInTheDocument()
    expect(bodies.length).toBe(sent)
  })

  test('a recovery code signs in when the phone is lost', async () => {
    const bodies = mockServer()
    await passwordStep()
    fireEvent.click(screen.getByRole('button', { name: /Lost your phone/ }))
    fireEvent.change(screen.getByLabelText('Recovery code'), { target: { value: 'ABCDE-FGHJK' } })
    fireEvent.click(screen.getByRole('button', { name: 'Unlock and sign in' }))

    expect(await screen.findByRole('navigation', { name: 'Owner bottom navigation' })).toBeInTheDocument()
    expect(bodies.at(-1)).toMatchObject({ totp_code: null, recovery_code: 'ABCDE-FGHJK' })
  })
})
