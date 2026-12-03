import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import type { PicId } from '../pics/pictures'
import { speak, type PhraseKey } from '../voice/speak'
import { ActionLabel } from './ActionLabel'
import { ACTION_BTN } from './actionButton'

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
  /** The word beside the picture; by default it follows the tone (Save, Approve, Reject, No). */
  label?: PhraseKey
}

const TONE_LABEL: Record<NonNullable<HoldToConfirmProps['tone']>, PhraseKey> = {
  ok: 'save',
  approve: 'approve',
  cancel: 'no',
  reject: 'reject',
}

const TONE_CLASS: Record<NonNullable<HoldToConfirmProps['tone']>, string> = {
  ok: 'bg-[var(--sm-ok)] text-[var(--sm-on-status)]',
  approve: 'bg-[var(--sm-ok)] text-[var(--sm-on-status)]',
  cancel: 'bg-[var(--sm-cancel)] text-[var(--sm-on-status)]',
  reject: 'bg-[var(--sm-cancel)] text-[var(--sm-on-status)]',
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
  label,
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
      data-holding={holding || undefined}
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
        ACTION_BTN,
        'relative w-full max-w-xs min-w-16 select-none overflow-hidden !border-transparent',
        TONE_CLASS[tone],
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 bg-[var(--sm-on-status)]/30 transition-none"
        style={{ width: `${progress}%` }}
      />
      <span className="relative flex items-center gap-2">
        <ActionLabel pic={pic} phrase={label ?? TONE_LABEL[tone]} tone="white" />
      </span>
    </button>
  )
}
