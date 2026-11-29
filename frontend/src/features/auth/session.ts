import type { components } from '@/api/schema'

export type Me = components['schemas']['Me']
export type Membership = components['schemas']['Membership']
export type TokenResponse = components['schemas']['TokenResponse']

export const TOKEN_STORAGE_KEY = 'pgcrm_access_token'
export const REFRESH_TOKEN_STORAGE_KEY = 'pgcrm_refresh_token'
export const EXPIRES_AT_STORAGE_KEY = 'pgcrm_expires_at'
export const ME_STORAGE_KEY = 'pgcrm_me'
export const ORG_STORAGE_KEY = 'pgcrm_org_id'

export interface AuthSession {
  token: string
  expiresAt: number | null
  me: Me
  orgId: string | null
}

/**
 * localStorage, or a stand-in that never throws: Safari private mode, blocked site data and full storage can
 * make every access throw, which used to crash sign-in. Writes then only last for this visit.
 */
function getStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null {
  if (typeof window === 'undefined') return null
  return {
    getItem: (k) => {
      try {
        return window.localStorage.getItem(k)
      } catch {
        return memory.get(k) ?? null
      }
    },
    setItem: (k, v) => {
      memory.set(k, v)
      try {
        window.localStorage.setItem(k, v)
      } catch {
        // kept in memory only
      }
    },
    removeItem: (k) => {
      memory.delete(k)
      try {
        window.localStorage.removeItem(k)
      } catch {
        // nothing stored
      }
    },
  }
}
const memory = new Map<string, string>()

export function getStoredToken(): string | null {
  return getStorage()?.getItem(TOKEN_STORAGE_KEY) ?? null
}

export function getStoredRefreshToken(): string | null {
  return getStorage()?.getItem(REFRESH_TOKEN_STORAGE_KEY) ?? null
}

export function getStoredExpiresAt(): number | null {
  const raw = getStorage()?.getItem(EXPIRES_AT_STORAGE_KEY)
  const n = raw ? Number.parseInt(raw, 10) : NaN
  return Number.isFinite(n) ? n : null
}

export function getStoredOrgId(): string | null {
  return getStorage()?.getItem(ORG_STORAGE_KEY) ?? null
}

function membershipsOf(me: Me | null | undefined): Membership[] {
  return Array.isArray(me?.memberships) ? me.memberships : []
}

export function resolveSelectedOrgId(me: Me, preferredOrgId: string | null): string | null {
  const memberships = membershipsOf(me)
  if (memberships.length === 1) {
    return memberships[0].org_id
  }
  if (preferredOrgId && memberships.some((m) => m.org_id === preferredOrgId)) {
    return preferredOrgId
  }
  return null
}

export function loadSession(): AuthSession | null {
  const storage = getStorage()
  if (!storage) return null

  const token = storage.getItem(TOKEN_STORAGE_KEY)
  const meRaw = storage.getItem(ME_STORAGE_KEY)
  if (!token || !meRaw) return null

  try {
    const me = JSON.parse(meRaw) as Me
    if (!me || typeof me !== 'object') throw new Error('corrupt session')
    const expiresRaw = storage.getItem(EXPIRES_AT_STORAGE_KEY)
    const expiresAt = expiresRaw ? Number.parseInt(expiresRaw, 10) : null
    const orgId = resolveSelectedOrgId(me, storage.getItem(ORG_STORAGE_KEY))
    if (orgId) {
      storage.setItem(ORG_STORAGE_KEY, orgId)
    } else {
      storage.removeItem(ORG_STORAGE_KEY)
    }
    return { token, expiresAt, me, orgId }
  } catch {
    clearStoredSession()
    return null
  }
}

export function saveTokenResponse(res: TokenResponse): AuthSession {
  const storage = getStorage()
  const expiresAt = Date.now() + res.expires_in * 1000
  const existingOrg = storage?.getItem(ORG_STORAGE_KEY) ?? null
  const orgId = resolveSelectedOrgId(res.me, existingOrg)

  if (storage) {
    storage.setItem(TOKEN_STORAGE_KEY, res.access_token)
    if (res.refresh_token) {
      storage.setItem(REFRESH_TOKEN_STORAGE_KEY, res.refresh_token)
    }
    storage.setItem(EXPIRES_AT_STORAGE_KEY, String(expiresAt))
    storage.setItem(ME_STORAGE_KEY, JSON.stringify(res.me))
    if (orgId) {
      storage.setItem(ORG_STORAGE_KEY, orgId)
    } else {
      storage.removeItem(ORG_STORAGE_KEY)
    }
  }

  return {
    token: res.access_token,
    expiresAt,
    me: res.me,
    orgId,
  }
}

export function saveSelectedOrgId(orgId: string | null): void {
  const storage = getStorage()
  if (!storage) return
  if (orgId) {
    storage.setItem(ORG_STORAGE_KEY, orgId)
  } else {
    storage.removeItem(ORG_STORAGE_KEY)
  }
}

export function saveMe(me: Me): void {
  const storage = getStorage()
  if (!storage) return
  storage.setItem(ME_STORAGE_KEY, JSON.stringify(me))
}

export function clearStoredSession(): void {
  const storage = getStorage()
  if (!storage) return
  storage.removeItem(TOKEN_STORAGE_KEY)
  storage.removeItem(REFRESH_TOKEN_STORAGE_KEY)
  storage.removeItem(EXPIRES_AT_STORAGE_KEY)
  storage.removeItem(ME_STORAGE_KEY)
  storage.removeItem(ORG_STORAGE_KEY)
}

export function getSelectedMembership(session: AuthSession | null): Membership | null {
  if (!session || !session.orgId) return null
  return membershipsOf(session.me).find((m) => m.org_id === session.orgId) ?? null
}
