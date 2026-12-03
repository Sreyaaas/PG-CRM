import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { speak, type PhraseKey } from '../voice/speak'

const HOLD_MS = 1000

export interface HoldToConfirmProps {
  onConfirm: () => void
  pic?: PicId
  phraseKey?: PhraseKey
  disabled?: boolean
  tone?: 'ok' | 'cancel' | 'approve' | 'reject'
  testId?: string
  ariaLabel?: string
  className?: string
}

const TONE_CLASS: Record<NonNullable<HoldToConfirmProps['tone']>, string> = {
  ok: 'border-green-600 bg-green-600 text-white',
  approve: 'border-green-600 bg-green-600 text-white',
  cancel: 'border-red-600 bg-red-600 text-white',
  reject: 'border-red-600 bg-red-600 text-white',
}

export function HoldToConfirm({
  onConfirm,
  pic = 'ok',
  phraseKey = 'hold-to-save',
  disabled = false,
  tone = 'ok',
  testId = 'hold-to-confirm',
  ariaLabel = 'Press and hold to confirm',
  className,
}: HoldToConfirmProps) {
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

  const startHold = () => {
    if (disabled) return
    clearHold()
    setHolding(true)
    startRef.current = Date.now()
    void speak(phraseKey)

    const tick = () => {
      const elapsed = Date.now() - startRef.current
      setProgress(Math.min(100, (elapsed / HOLD_MS) * 100))
      if (elapsed < HOLD_MS) {
        rafRef.current = window.requestAnimationFrame(tick)
      }
    }
    rafRef.current = window.requestAnimationFrame(tick)

    timerRef.current = window.setTimeout(() => {
      clearHold()
      onConfirm()
    }, HOLD_MS)
  }

  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={ariaLabel}
      disabled={disabled}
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
        'relative flex min-h-20 min-w-20 select-none items-center justify-center overflow-hidden rounded-2xl border-2 px-6 py-3 shadow-md transition-transform active:scale-95 disabled:opacity-40',
        TONE_CLASS[tone],
        holding && 'ring-4 ring-black/20',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 bg-white/30 transition-none"
        style={{ width: `${progress}%` }}
      />
      <span className="relative flex items-center gap-3">
        <Pic id={pic} size="md" />
      </span>
    </button>
  )
}
