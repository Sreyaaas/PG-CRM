/**
 * iOS Safari keeps the layout viewport the same height when the on-screen keyboard opens, so anything fixed to
 * the bottom (bottom sheets, their Save button, the tab bar) ends up behind the keyboard. Track how much of the
 * screen the keyboard covers via `visualViewport` and expose it as `--kb-inset` plus `data-keyboard="open"` on
 * <html>. On Android Chrome the layout viewport shrinks with the keyboard, so the inset stays ~0 there.
 */
export function installKeyboardInset(win: Window = window): () => void {
  const vv = win.visualViewport
  if (!vv) return () => {}
  const root = win.document.documentElement
  let frame = 0
  const update = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      const inset = Math.max(0, Math.round(win.innerHeight - vv.height - vv.offsetTop))
      root.style.setProperty('--kb-inset', `${inset}px`)
      if (inset > 120) root.dataset.keyboard = 'open'
      else delete root.dataset.keyboard
    })
  }
  vv.addEventListener('resize', update)
  vv.addEventListener('scroll', update)
  update()
  return () => {
    cancelAnimationFrame(frame)
    vv.removeEventListener('resize', update)
    vv.removeEventListener('scroll', update)
  }
}
