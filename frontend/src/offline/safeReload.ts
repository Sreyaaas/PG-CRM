/**
 * A new version of the app is active and the page should reload, but not while someone is mid-way through
 * something: logging a payment in a sheet, typing in a field, or on a half-filled form page. Reloading then would
 * throw their input away.
 */
export function isUserBusy(doc: Document = document, path: string = window.location.pathname): boolean {
  if (doc.querySelector('[role="dialog"][aria-modal="true"]')) return true
  const active = doc.activeElement
  if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return true
  // Full-page forms (add property, log expense, edit…).
  if (/\/(new|edit)\/?$/.test(path)) return true
  for (const el of Array.from(doc.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('form input, form textarea'))) {
    if (el instanceof HTMLInputElement) {
      if (el.type === 'hidden' || el.type === 'search' || el.type === 'submit' || el.type === 'button') continue
      if (el.type === 'checkbox' || el.type === 'radio') {
        if (el.checked !== el.defaultChecked) return true
        continue
      }
      if (el.type === 'file') {
        if (el.files && el.files.length > 0) return true
        continue
      }
    }
    if (el.value !== el.defaultValue) return true
  }
  return false
}

/**
 * Reload now if the user isn't busy; otherwise as soon as they are done (checked every few seconds) or when they
 * switch away from the app. Returns a function that cancels the wait.
 */
export function reloadWhenIdle(
  reload: () => void = () => window.location.reload(),
  opts: { intervalMs?: number; busy?: () => boolean } = {},
): () => void {
  const busy = opts.busy ?? (() => isUserBusy())
  if (!busy()) {
    reload()
    return () => {}
  }
  let done = false
  const finish = () => {
    if (done) return
    done = true
    cleanup()
    reload()
  }
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') finish()
  }
  let idleChecks = 0
  const timer = window.setInterval(() => {
    // Two quiet checks in a row, so closing one sheet to open the next doesn't trigger it.
    idleChecks = busy() ? 0 : idleChecks + 1
    if (idleChecks >= 2) finish()
  }, opts.intervalMs ?? 3000)
  function cleanup() {
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibility)
  }
  document.addEventListener('visibilitychange', onVisibility)
  return () => {
    done = true
    cleanup()
  }
}
