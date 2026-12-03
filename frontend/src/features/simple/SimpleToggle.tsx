import { ChevronRight, LogOut, Volume2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSimpleMode } from './simpleMode'
import { getPhraseText } from './voice/phrases'

export function SimpleToggle({ className, onExit }: { className?: string; onExit?: () => void }) {
  const { isSimpleMode, prefs, turnOn, turnOff } = useSimpleMode()
  if (!isSimpleMode) {
    return (
      <button
        type="button"
        onClick={turnOn}
        data-testid="simple-mode-enter"
        className={cn(
          'flex min-h-16 w-full items-center justify-between gap-3 rounded-card border border-brand bg-brand-soft px-4 py-3 text-left text-brand-ink shadow-sm transition-transform active:scale-[0.99]',
          className,
        )}
      >
        <span className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-on-brand">
            <Volume2 className="size-6" aria-hidden="true" />
          </span>
          <span className="flex flex-col">
            <span className="text-base font-bold leading-tight">Simple Mode</span>
            <span className="text-xs opacity-85">Big pictures &amp; voice</span>
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0 opacity-80" aria-hidden="true" />
      </button>
    )
  }

  // Exit is one tap on this button, then the green tick on the confirm screen (onExit). Without a confirm screen
  // (the first-time language picker), one tap turns it off.
  return (
    <button
      type="button"
      data-testid="simple-mode-exit"
      aria-label="Leave Simple Mode"
      onClick={onExit ?? turnOff}
      className={cn(
        'sm-ghost flex min-h-11 select-none items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-semibold text-ink',
        className,
      )}
    >
      <LogOut className="size-[18px]" strokeWidth={2.25} aria-hidden="true" />
      <span>{getPhraseText('exit-short', prefs.lang ?? 'en')}</span>
    </button>
  )
}
