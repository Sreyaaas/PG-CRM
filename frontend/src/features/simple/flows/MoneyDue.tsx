import { useEffect, useState } from 'react'
import { useDuesQuery } from '@/features/dues/api'
import { BigAmount } from '../parts/BigAmount'
import { Pic } from '../pics/Pic'
import { PRACTICE_DUES } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { sayAmount } from '../voice/speak'

export function MoneyDue() {
  const { isPractice } = useSimpleMode()
  const duesQuery = useDuesQuery(null)
  const [index, setIndex] = useState(0)

  const dues = isPractice
    ? PRACTICE_DUES
    : Array.isArray(duesQuery.data)
      ? duesQuery.data
      : []

  const current = dues[index] ?? dues[0]

  useEffect(() => {
    if (current) {
      void sayAmount(current.outstanding_paise)
    }
  }, [current, index])

  if (!isPractice && duesQuery.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="money-due" size="xl" />
      </div>
    )
  }

  if (!current) {
    return (
      <div data-testid="simple-due-empty" className="flex flex-1 flex-col items-center justify-center gap-4">
        <Pic id="ok" size="xl" />
      </div>
    )
  }

  return (
    <div data-testid="simple-due" className="flex flex-1 flex-col items-center justify-between gap-3 py-2">
      <div className="flex flex-col items-center gap-2">
        <Pic id="money-due" size="lg" />
        <div className="flex items-center gap-2">
          <Pic id="room" size="sm" />
          <span data-testid="due-bed-label" className="sm-room-number text-ink">
            {current.bed_label}
          </span>
        </div>
      </div>

      <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-red-200 bg-red-50/60 px-6 py-4">
        <BigAmount paise={current.outstanding_paise} tone="danger" />
        {current.days_overdue > 0 && (
          <div className="flex items-center gap-2 text-red-700">
            <Pic id="calendar" size="sm" />
            <span data-testid="due-days-late" className="sm-tabular text-2xl font-black">
              {current.days_overdue}
            </span>
          </div>
        )}
      </div>

      <div className="flex w-full items-center justify-center gap-3">
        {current.whatsapp_url && (
          <a
            href={current.whatsapp_url}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="due-whatsapp"
            aria-label="Send WhatsApp reminder"
            className="flex min-h-16 flex-1 items-center justify-center rounded-2xl border-2 border-green-600 bg-green-600 p-3 text-white shadow-sm active:scale-95"
          >
            <Pic id="whatsapp" size="md" />
          </a>
        )}
        {current.phone && (
          <a
            href={`tel:${current.phone}`}
            data-testid="due-call"
            aria-label="Call resident"
            className="flex min-h-16 flex-1 items-center justify-center rounded-2xl border-2 border-line bg-surface p-3 shadow-sm active:scale-95"
          >
            <Pic id="call" size="md" />
          </a>
        )}
        {dues.length > 1 && (
          <button
            type="button"
            data-testid="due-next"
            aria-label="Next"
            onClick={() => setIndex((i) => (i + 1) % dues.length)}
            className="flex min-h-16 min-w-20 items-center justify-center rounded-2xl border-2 border-line bg-surface p-3 shadow-sm active:scale-95"
          >
            <Pic id="more" size="md" />
          </button>
        )}
      </div>
    </div>
  )
}
