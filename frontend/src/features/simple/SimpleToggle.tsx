import { useEffect, useRef, useState } from 'react'
import { Sparkles, Volume2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSimpleMode } from './simpleMode'

const HOLD_TO_EXIT_MS = 2000

export function SimpleToggle({ className }: { className?: string }) {
  const { isSimpleMode, turnOn, turnOff } = useSimpleMode()
  const [holding, setHolding] = useState(false)
  const [progress, setProgress] = useState(0)
  const timerRef = useRef<number | null>(null)
  const rafRef = useRef<number | null>(null)
  const startRef = useRef<number>(0)

  const clearHold = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    setHolding(false)
    setProgress(0)
  }

  useEffect(() => clearHold, [])

  if (!isSimpleMode) {
    return (
      <button
        type="button"
        onClick={turnOn}
        data-testid="simple-mode-enter"
        className={cn(
          'flex min-h-16 w-full items-center justify-between gap-3 rounded-card border-2 border-brand bg-brand-soft px-4 py-3 text-left text-brand-ink shadow-sm transition-transform active:scale-[0.99]',
          className,
        )}
      >
        <span className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
            <Volume2 className="size-6" aria-hidden="true" />
          </span>
          <span className="flex flex-col">
            <span className="text-base font-bold leading-tight">Simple Mode</span>
            <span className="text-xs opacity-85">Big pictures &amp; voice</span>
          </span>
        </span>
        <Sparkles className="size-5 shrink-0 opacity-80" aria-hidden="true" />
      </button>
    )
  }

  const startHold = () => {
    clearHold()
    setHolding(true)
    startRef.current = Date.now()

    const tick = () => {
      const elapsed = Date.now() - startRef.current
      const pct = Math.min(100, (elapsed / HOLD_TO_EXIT_MS) * 100)
      setProgress(pct)
      if (elapsed < HOLD_TO_EXIT_MS) {
        rafRef.current = window.requestAnimationFrame(tick)
      }
    }
    rafRef.current = window.requestAnimationFrame(tick)

    timerRef.current = window.setTimeout(() => {
      clearHold()
      turnOff()
    }, HOLD_TO_EXIT_MS)
  }

  return (
    <button
      type="button"
      data-testid="simple-mode-exit"
      aria-label="Hold 2 seconds to exit Simple Mode"
      onPointerDown={startHold}
      onPointerUp={clearHold}
      onPointerLeave={clearHold}
      onPointerCancel={clearHold}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
          e.preventDefault()
          startHold()
        }
      }}
      onKeyUp={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          clearHold()
        }
      }}
      className={cn(
        'relative flex min-h-12 select-none items-center gap-2 overflow-hidden rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink shadow-sm',
        holding && 'border-brand',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 bg-brand/25 transition-none"
        style={{ width: `${progress}%` }}
      />
      <Volume2 className="relative size-4 text-brand-ink" aria-hidden="true" />
      <span className="relative">{holding ? 'Keep holding…' : 'Hold to exit'}</span>
    </button>
  )
}
