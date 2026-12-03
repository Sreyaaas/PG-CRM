import { useEffect, useRef, useState } from 'react'
import { speak } from '../voice/speak'
import { ActionLabel } from './ActionLabel'
import { ACTION_BTN } from './actionButton'
import { cn } from '@/lib/utils'

export interface CancelCountdownProps {
  seconds?: number
  onSend: () => void
  onCancel: () => void
}

export function CancelCountdown({ seconds = 5, onSend, onCancel }: CancelCountdownProps) {
  const [remaining, setRemaining] = useState(seconds)
  const sentRef = useRef(false)
  const onSendRef = useRef(onSend)

  useEffect(() => {
    onSendRef.current = onSend
  }, [onSend])

  // Tick once a second. Saving happens in the effect below, not inside the state update, so React never sees a
  // parent update in the middle of rendering this component.
  useEffect(() => {
    sentRef.current = false
    const interval = window.setInterval(() => {
      setRemaining((prev) => Math.max(0, prev - 1))
    }, 1000)
    return () => window.clearInterval(interval)
  }, [seconds])

  useEffect(() => {
    if (remaining > 0 || sentRef.current) return
    sentRef.current = true
    onSendRef.current()
  }, [remaining])

  const handleCancel = () => {
    if (sentRef.current) return
    sentRef.current = true
    void speak('cancelled')
    onCancel()
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
      {/* The ring drains as the seconds run out. */}
      <div className="relative flex size-24 items-center justify-center">
        <svg viewBox="0 0 120 120" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
          <circle cx="60" cy="60" r="54" fill="none" stroke="var(--line)" strokeWidth="6" />
          <circle
            cx="60"
            cy="60"
            r="54"
            fill="none"
            stroke="var(--sm-cancel)"
            strokeWidth="6"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset={1 - remaining / seconds}
            className="transition-[stroke-dashoffset] duration-1000 ease-linear"
          />
        </svg>
        <span data-testid="cancel-countdown-value" className="sm-tabular text-4xl font-bold text-ink">
          {remaining}
        </span>
      </div>
      <button
        type="button"
        data-testid="cancel-countdown-stop"
        aria-label="Stop and cancel"
        onClick={handleCancel}
        className={cn(ACTION_BTN, 'w-full max-w-xs bg-surface')}
      >
        <ActionLabel pic="cancel" phrase="stop" tone="own" />
      </button>
    </div>
  )
}
