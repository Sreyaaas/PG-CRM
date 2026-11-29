import { RefreshCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * "New version ready · Update now". `busy` (a sheet or half-filled form is open) adds a note that nothing is
 * lost by waiting: the update applies by itself the next time they leave the app.
 */
export function UpdatePrompt({
  onReload,
  onDismiss,
  busy = false,
}: {
  onReload: () => void
  onDismiss: () => void
  busy?: boolean
}) {
  return (
    <div className="safe-x pointer-events-none fixed inset-x-0 bottom-[calc(var(--bottomnav-h,0px)+16px+env(safe-area-inset-bottom))] z-[60] mx-auto max-w-md print:hidden">
      <div
        role="status"
        aria-label="App update"
        className="anim-pop pointer-events-auto flex items-center gap-3 rounded-xl border border-line bg-surface py-2 pl-3.5 pr-1 text-[14px] text-ink shadow-lg"
      >
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
          <RefreshCw className="size-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1 leading-snug">
          <span className="block font-semibold">New version ready</span>
          <span className="block text-[12.5px] text-muted">
            {busy ? 'Finish what you’re doing; it updates when you leave the app.' : 'Takes a second.'}
          </span>
        </span>
        <Button type="button" size="sm" variant="brand" onClick={onReload}>
          Update now
        </Button>
        <button
          type="button"
          aria-label="Dismiss update notice"
          onClick={onDismiss}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
