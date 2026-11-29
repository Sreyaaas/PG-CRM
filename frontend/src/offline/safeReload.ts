/**
 * A new version of the app is ready. It is offered ("Update now"); it never reloads in front of the user. If they
 * don't tap it, it applies itself the next time the app goes to the background, but only when nothing would be
 * lost: no open sheet, no field being typed in, no half-filled form. (A caretaker switching to the bank app to copy
 * a UTR mid-payment must come back to the same form.)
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
 * Apply the update when the user leaves the app (it goes to the background) and nothing would be lost. Returns a
 * function that stops waiting.
 */
export function reloadWhenAway(
  reload: () => void = () => window.location.reload(),
  opts: { busy?: () => boolean } = {},
): () => void {
  const busy = opts.busy ?? (() => isUserBusy())
  const onVisibility = () => {
    if (document.visibilityState === 'hidden' && !busy()) {
      document.removeEventListener('visibilitychange', onVisibility)
      reload()
    }
  }
  document.addEventListener('visibilitychange', onVisibility)
  return () => document.removeEventListener('visibilitychange', onVisibility)
}
