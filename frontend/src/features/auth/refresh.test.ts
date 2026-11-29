import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { createApiClient } from '@/api/client'
import { normalizeIndianMobile } from '@/lib/phone'
import {
  EXPIRES_AT_STORAGE_KEY,
  getSelectedMembership,
  getStoredRefreshToken,
  getStoredToken,
  ME_STORAGE_KEY,
  REFRESH_TOKEN_STORAGE_KEY,
  TOKEN_STORAGE_KEY,
  type AuthSession,
} from './session'

const ME = { id: 'u', phone: '9000000002', full_name: 'Ravi', memberships: [] }

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function seed({ expiresInMs = 10 * 60_000 } = {}) {
  localStorage.setItem(TOKEN_STORAGE_KEY, 'old-access')
  localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, 'refresh-1')
  localStorage.setItem(EXPIRES_AT_STORAGE_KEY, String(Date.now() + expiresInMs))
  localStorage.setItem(ME_STORAGE_KEY, JSON.stringify(ME))
}

/** API where `old-access` is expired: /me answers 401 for it and 200 for `new-access`. */
function mockApi(refresh: () => Response | Promise<Response>) {
  const calls: string[] = []
  const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const req = input as Request
    const path = new URL(req.url).pathname
    calls.push(`${path} ${req.headers.get('Authorization') ?? ''}`.trim())
    if (path.endsWith('/auth/refresh')) {
      const body = (await req.clone().json()) as { refresh_token: string }
      calls[calls.length - 1] += ` ${body.refresh_token}`
      return refresh()
    }
    if (req.headers.get('Authorization') === 'Bearer new-access') return json(ME)
    return json({ error: { code: 'unauthorized', message: 'Not signed in' } }, 401)
  })
  return { calls, spy }
}

const TOKENS = {
  access_token: 'new-access',
  token_type: 'bearer',
  expires_in: 900,
  refresh_token: 'refresh-2',
  refresh_expires_in: 2_592_000,
  me: ME,
}

function client(onUnauthorized = vi.fn()) {
  return {
    onUnauthorized,
    api: createApiClient({
      baseUrl: 'http://localhost:8000/api/v1',
      getToken: () => localStorage.getItem(TOKEN_STORAGE_KEY),
      getOrgId: () => null,
      onUnauthorized,
    }),
  }
}

describe('Staying signed in (15-minute access tokens)', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  test('a 401 refreshes once, retries the call with the new token and rotates the refresh token', async () => {
    seed()
    const { calls } = mockApi(() => json(TOKENS))
    const { api, onUnauthorized } = client()

    const { data } = await api.GET('/api/v1/me')

    expect(data?.full_name).toBe('Ravi')
    expect(calls).toEqual([
      '/api/v1/me Bearer old-access',
      '/api/v1/auth/refresh refresh-1',
      '/api/v1/me Bearer new-access',
    ])
    expect(getStoredToken()).toBe('new-access')
    expect(getStoredRefreshToken()).toBe('refresh-2')
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  test('a POST with a body (logging a payment) is resent with the same body after the refresh', async () => {
    seed()
    const bodies: string[] = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const req = input as Request
      if (new URL(req.url).pathname.endsWith('/auth/refresh')) return json(TOKENS)
      bodies.push(await req.clone().text())
      if (req.headers.get('Authorization') === 'Bearer new-access') return json({ id: 'pay-1' }, 201)
      return json({ error: { code: 'unauthorized', message: 'Not signed in' } }, 401)
    })
    const { api, onUnauthorized } = client()

    const body = { resident_id: 'r1', amount_paise: 600000, method: 'cash' }
    const { data } = await api.POST('/api/v1/payments', {
      params: { header: { 'x-org-id': 'org-1' } },
      body: body as never,
    })

    expect(data).toEqual({ id: 'pay-1' })
    expect(bodies).toHaveLength(2)
    expect(JSON.parse(bodies[1])).toEqual(body)
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  test('parallel calls share one refresh (a second use of a refresh token would end the session)', async () => {
    seed()
    const { calls } = mockApi(() => json(TOKENS))
    const { api } = client()

    await Promise.all([api.GET('/api/v1/me'), api.GET('/api/v1/me'), api.GET('/api/v1/me')])

    expect(calls.filter((c) => c.includes('/auth/refresh'))).toHaveLength(1)
  })

  test('refreshes before a token that is about to expire is used', async () => {
    seed({ expiresInMs: 20_000 })
    const { calls } = mockApi(() => json(TOKENS))
    const { api } = client()

    await api.GET('/api/v1/me')

    expect(calls).toEqual(['/api/v1/auth/refresh refresh-1', '/api/v1/me Bearer new-access'])
  })

  test('a refused refresh signs out', async () => {
    seed()
    mockApi(() => json({ error: { code: 'unauthorized', message: 'Session ended' } }, 401))
    const { api, onUnauthorized } = client()

    await expect(api.GET('/api/v1/me')).rejects.toMatchObject({ status: 401 })
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
    expect(getStoredToken()).toBeNull()
    expect(getStoredRefreshToken()).toBeNull()
  })

  test('no network during refresh keeps the session (the offline queue retries later)', async () => {
    seed()
    mockApi(() => {
      throw new TypeError('Failed to fetch')
    })
    const { api, onUnauthorized } = client()

    await expect(api.GET('/api/v1/me')).rejects.toMatchObject({ status: 401 })
    expect(onUnauthorized).not.toHaveBeenCalled()
    expect(getStoredRefreshToken()).toBe('refresh-1')
  })

  test('login itself never triggers a refresh', async () => {
    seed()
    const { calls } = mockApi(() => json(TOKENS))
    const { api, onUnauthorized } = client()

    await expect(
      api.POST('/api/v1/auth/login', { body: { phone: '9000000001', password: 'wrong-one' } }),
    ).rejects.toMatchObject({ status: 401 })
    expect(calls.some((c) => c.includes('/auth/refresh'))).toBe(false)
    expect(onUnauthorized).not.toHaveBeenCalled()
  })
})

describe('Sign-in edge cases', () => {
  test.each([
    ['+91 98765 43210', '9876543210'],
    ['098765 43210', '9876543210'],
    ['91-98765-43210', '9876543210'],
    ['9876543210', '9876543210'],
    ['  98765 43210 ', '9876543210'],
    ['12345', '12345'],
  ])('phone %j is read as %j', (input, expected) => {
    expect(normalizeIndianMobile(input)).toBe(expected)
  })

  test('a stored user without memberships does not crash', () => {
    const session = { token: 't', expiresAt: null, me: { ...ME, memberships: undefined }, orgId: 'org-1' }
    expect(getSelectedMembership(session as unknown as AuthSession)).toBeNull()
  })
})
