import {
  clearStoredSession,
  getStoredExpiresAt,
  getStoredRefreshToken,
  getStoredToken,
  saveTokenResponse,
  type TokenResponse,
} from './session'

/**
 * Keeps staff signed in. Access tokens live 15 minutes; the API also returns a 30-day, single-use refresh token.
 * Before this existed, everyone was sent back to the login screen every 15 minutes.
 *
 * Rules:
 * - One refresh at a time, also across tabs (Web Locks where available): the API treats reuse of an old refresh
 *   token as theft and ends the whole session, so two parallel refreshes must never happen.
 * - Offline is not "signed out": a network failure keeps the session (the offline queue retries later).
 */
export type RefreshResult = { kind: 'ok'; token: string } | { kind: 'signed_out' } | { kind: 'offline' }

type Listener = (res: TokenResponse) => void
const listeners = new Set<Listener>()

/** AuthContext subscribes so the signed-in user (`me`) stays in sync with each refresh. */
export function onTokensRefreshed(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Refresh this long before expiry, so a request never goes out with a token about to die. */
const EARLY_MS = 60_000

export function accessTokenExpiringSoon(now = Date.now()): boolean {
  const expiresAt = getStoredExpiresAt()
  return expiresAt !== null && expiresAt - now < EARLY_MS
}

let inflight: Promise<RefreshResult> | null = null
let refreshUrl = '/api/v1/auth/refresh'
let fetchImpl: () => typeof globalThis.fetch = () => globalThis.fetch

export function configureRefresh(opts: { url: string; fetch?: () => typeof globalThis.fetch }): void {
  refreshUrl = opts.url
  if (opts.fetch) fetchImpl = opts.fetch
}

/**
 * Get a fresh access token. `staleToken` is the token a request just used: if another request or tab already
 * replaced it, that newer token is returned without calling the API again.
 */
export function refreshAccessToken(staleToken: string | null): Promise<RefreshResult> {
  if (inflight) return inflight
  const run = async (): Promise<RefreshResult> => {
    const current = getStoredToken()
    if (current && current !== staleToken && !accessTokenExpiringSoon()) return { kind: 'ok', token: current }
    const refreshToken = getStoredRefreshToken()
    if (!refreshToken) return { kind: 'signed_out' }
    let res: Response
    try {
      res = await fetchImpl()(
        new Request(refreshUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        }),
      )
    } catch {
      return { kind: 'offline' }
    }
    if (res.status === 401 || res.status === 403 || res.status === 422) {
      // Revoked, reused, expired or the account was deactivated: the session is over.
      clearStoredSession()
      return { kind: 'signed_out' }
    }
    if (!res.ok) return { kind: 'offline' } // 5xx / proxy trouble: try again later, don't sign out
    const body = (await res.json()) as TokenResponse
    saveTokenResponse(body)
    for (const l of listeners) l(body)
    return { kind: 'ok', token: body.access_token }
  }

  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  const started: Promise<RefreshResult> = locks
    ? locks.request('pgcrm-auth-refresh', () => run()).then((r) => r)
    : run()
  const p = started.finally(() => {
    inflight = null
  })
  inflight = p
  return p
}
