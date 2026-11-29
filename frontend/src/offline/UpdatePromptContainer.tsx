import { useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { reloadWhenIdle } from './safeReload'
import { UpdatePrompt } from './UpdatePrompt'

/**
 * Registers the service worker. When a new version takes over, the page reloads to pick it up, but only once the
 * user isn't in the middle of something (open sheet, field being typed in, half-filled form); until then a toast
 * offers "Reload to update". An installed iOS app rarely checks for a new version on its own, so also check each
 * time it comes back to the foreground (and at most every 10 minutes while it stays open).
 */
export function UpdatePromptContainer() {
  const [waiting, setWaiting] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  useRegisterSW({
    onNeedReload() {
      setWaiting(true)
      reloadWhenIdle()
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return
      let last = Date.now()
      const check = () => {
        if (document.visibilityState !== 'visible' || Date.now() - last < 60_000) return
        last = Date.now()
        void registration.update().catch(() => {})
      }
      document.addEventListener('visibilitychange', check)
      window.setInterval(check, 10 * 60_000)
    },
  })

  if (!waiting || dismissed) return null
  return <UpdatePrompt onReload={() => window.location.reload()} onDismiss={() => setDismissed(true)} />
}
