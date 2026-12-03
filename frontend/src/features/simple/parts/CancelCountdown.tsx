import { useEffect, useRef, useState } from 'react'
import { Pic } from '../pics/Pic'
import { speak } from '../voice/speak'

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

  useEffect(() => {
    sentRef.current = false

    const interval = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval)
          if (!sentRef.current) {
            sentRef.current = true
            onSendRef.current()
          }
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => {
      window.clearInterval(interval)
    }
  }, [seconds])

  const handleCancel = () => {
    if (sentRef.current) return
    sentRef.current = true
    void speak('cancelled')
    onCancel()
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
      <div
        data-testid="cancel-countdown-value"
        className="sm-tabular flex size-32 items-center justify-center rounded-full border-4 border-red-600 bg-red-50 text-6xl font-black text-red-700"
      >
        {remaining}
      </div>
      <button
        type="button"
        data-testid="cancel-countdown-stop"
        aria-label="Stop and cancel"
        onClick={handleCancel}
        className="flex min-h-24 w-full max-w-xs items-center justify-center gap-3 rounded-3xl border-4 border-red-600 bg-red-600 p-4 text-white shadow-lg active:scale-95"
      >
        <Pic id="cancel" size="lg" />
      </button>
    </div>
  )
}
