import { useEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { setSwRegistration } from './appVersion'
import { isUserBusy, reloadWhenAway } from './safeReload'
import { UpdatePrompt } from './UpdatePrompt'

/**
 * Registers the service worker and offers each new version: "New version ready · Update now". It never reloads
 * in front of the user. Not tapped, it applies itself when the app goes to the background with nothing unsaved.
 *
 * An installed app (iPhone especially) is usually resumed, not restarted, so the browser rarely checks for a new
 * version by itself: check every time the app comes back to the foreground, and every 10 minutes while open.
 */
export function UpdatePromptContainer() {
  const [ready, setReady] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const stopWaiting = useRef<(() => void) | null>(null)

  useRegisterSW({
    onNeedReload() {
      setReady(true)
      setDismissed(false)
      stopWaiting.current?.()
      stopWaiting.current = reloadWhenAway()
    },
    onRegisteredSW(_url, registration) {
      setSwRegistration(registration)
      if (!registration) return
      let last = 0
      const check = () => {
        if (document.visibilityState !== 'visible' || Date.now() - last < 30_000) return
        last = Date.now()
        void registration.update().catch(() => {})
      }
      document.addEventListener('visibilitychange', check)
      // iOS resumes installed apps in different ways (sometimes from the back/forward cache, sometimes only a focus).
      window.addEventListener('pageshow', check)
      window.addEventListener('focus', check)
      window.addEventListener('online', check)
      window.setInterval(check, 10 * 60_000)
    },
  })

  useEffect(() => () => stopWaiting.current?.(), [])

  if (!ready || dismissed) return null
  return (
    <UpdatePrompt
      busy={isUserBusy()}
      onReload={() => window.location.reload()}
      onDismiss={() => setDismissed(true)}
    />
  )
}
