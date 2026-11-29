import { apiClient } from '@/api/client'
import { isIosSafari, isStandaloneMode } from '@/features/settings/installPrompt'

/**
 * Turning push notifications on for this device. iPhone: only in the app added to the Home Screen (iOS 16.4+),
 * and only from a tap (Apple requires a user gesture for the permission prompt).
 */
export type PushState =
  | 'on'
  | 'off'
  | 'blocked' // the user said no; only the phone's settings can undo it
  | 'install-first' // iPhone in Safari: add to Home Screen first
  | 'unsupported'

export function pushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

export async function getPushState(): Promise<PushState> {
  if (!pushSupported()) return isIosSafari() && !isStandaloneMode() ? 'install-first' : 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  return sub && Notification.permission === 'granted' ? 'on' : 'off'
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (value.length % 4)) % 4)
  const raw = atob((value + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export type EnableResult = 'on' | 'blocked' | 'not-configured' | 'unsupported' | 'failed'

/** Must run from a tap. Asks permission, subscribes this device and registers it with the API. */
export async function enablePush(orgId: string): Promise<EnableResult> {
  if (!pushSupported()) return 'unsupported'
  const { data } = await apiClient.GET('/api/v1/push/config', { params: { header: { 'x-org-id': orgId } } })
  const key = data?.public_key
  if (!key) return 'not-configured'
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission === 'denied' ? 'blocked' : 'failed'
  try {
    // getRegistration, not `ready`: `ready` never settles when no service worker is registered (dev server).
    const reg = await navigator.serviceWorker.getRegistration()
    if (!reg) return 'unsupported'
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(key) }))
    const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } }
    if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) return 'failed'
    await apiClient.POST('/api/v1/push/subscriptions', {
      params: { header: { 'x-org-id': orgId } },
      body: { endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth } },
    })
    return 'on'
  } catch {
    return 'failed'
  }
}

export async function disablePush(orgId: string): Promise<void> {
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  if (!sub) return
  await apiClient
    .POST('/api/v1/push/subscriptions/remove', {
      params: { header: { 'x-org-id': orgId } },
      body: { endpoint: sub.endpoint },
    })
    .catch(() => {})
  await sub.unsubscribe().catch(() => {})
}

/** Sends a test notification to the signed-in member's own devices (to check or demo notifications on one phone).
 * Returns a sentence to show. */
export async function sendTestPush(orgId: string): Promise<{ ok: boolean; message: string }> {
  try {
    const { data } = await apiClient.POST('/api/v1/push/test', { params: { header: { 'x-org-id': orgId } } })
    if (data && data.sent > 0) {
      return {
        ok: true,
        message: 'Sent. It arrives in a few seconds; lock the phone or switch apps to see it the way others will.',
      }
    }
    return { ok: false, message: "Couldn't reach this device. Turn notifications off and on again, then retry." }
  } catch (e) {
    return { ok: false, message: e instanceof Error && e.message ? e.message : "Couldn't send a test. Try again." }
  }
}
