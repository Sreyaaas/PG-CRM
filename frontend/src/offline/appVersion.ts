/**
 * Which build is running, and a manual "Check for updates". On an installed iPhone app there's no address bar or
 * reload, so this is the only way to see the version and ask for a new one on the spot.
 */
export const APP_BUILD: string = (import.meta.env.VITE_APP_BUILD as string | undefined) || 'dev'

let registration: ServiceWorkerRegistration | null = null

export function setSwRegistration(r: ServiceWorkerRegistration | undefined): void {
  registration = r ?? null
}

export type UpdateCheck = 'downloading' | 'latest' | 'offline' | 'unavailable'

/** 'downloading': a new version was found; the "New version ready" banner appears once it's in. */
export async function checkForUpdate(): Promise<UpdateCheck> {
  if (!registration) return 'unavailable'
  try {
    await registration.update()
  } catch {
    return 'offline'
  }
  return registration.installing || registration.waiting ? 'downloading' : 'latest'
}
