import { useEffect, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import { useDuesQuery } from '@/features/dues/api'
import { BigAmount } from '../parts/BigAmount'
import { cn } from '@/lib/utils'
import { AllClear } from '../parts/AllClear'
import { Pic } from '../pics/Pic'
import { PRACTICE_DUES } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { sayAmount } from '../voice/speak'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'

/**
 * Who owes rent, one person at a time, with their name and the fixed amount. The owner reminds (WhatsApp, call);
 * only the caretaker collects, straight from here, with nothing to type.
 */
export function MoneyDue() {
  const { isPractice } = useSimpleMode()
  const { membership } = useAuth()
  const isCaretaker = membership?.role !== 'owner'
  const navigate = useNavigate()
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
    return <AllClear topic="money-due" testId="simple-due-empty" />
  }

  return (
    <div
      data-testid="simple-due"
      className="flex flex-1 flex-col items-center justify-between gap-3 py-2"
    >
      <div className="flex flex-col items-center gap-2">
        <Pic id="money-due" size="lg" />
        {current.bed_label && (
          <span data-testid="due-bed-label" className="sm-room-number">
            {current.bed_label}
          </span>
        )}
        <span data-testid="due-name" className="text-center text-xl font-semibold text-ink">
          {current.full_name}
        </span>
      </div>

      <div
        className="sm-card flex flex-col items-center gap-3 px-6 pb-4"
        style={{ '--card-paint': 'var(--sm-money-due)' } as CSSProperties}
      >
        <BigAmount paise={current.outstanding_paise} tone="danger" />
        {current.days_overdue > 0 && (
          <div className="flex items-center gap-2 text-[var(--sm-money-due)]">
            <Pic id="calendar" size="sm" />
            <span
              data-testid="due-days-late"
              className="sm-tabular text-2xl font-bold"
            >
              {current.days_overdue}
            </span>
          </div>
        )}
      </div>

      <div className="flex w-full flex-col items-center gap-3">
        {isCaretaker && (
          <button
            type="button"
            data-testid="due-collect"
            onClick={() => navigate(`/caretaker/s/collect?resident=${current.resident_id}`)}
            className={cn(ACTION_BTN, 'w-full !border-transparent bg-[var(--sm-ok)]')}
          >
            <ActionLabel pic="collect-rent" phrase="collect" tone="white" />
          </button>
        )}
        {dues.length > 1 && (
          <button
            type="button"
            data-testid="due-next"
            aria-label="Next"
            onClick={() => setIndex((i) => (i + 1) % dues.length)}
            className={cn(PAGER_BTN, 'self-end')}
          >
            <ActionLabel pic="more" phrase="next" />
          </button>
        )}
        <div className="flex w-full items-center gap-3">
          {current.whatsapp_url && (
            <a
              href={current.whatsapp_url}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="due-whatsapp"
              aria-label="Send WhatsApp reminder"
              className={cn(
                ACTION_BTN,
                'flex-1 !border-transparent bg-[var(--sm-whatsapp)] px-3',
              )}
            >
              <ActionLabel pic="whatsapp" phrase="whatsapp" tone="white" />
            </a>
          )}
          {current.phone && (
            <a
              href={`tel:${current.phone}`}
              data-testid="due-call"
              aria-label="Call resident"
              className={cn(ACTION_BTN, 'flex-1 bg-surface px-3')}
            >
              <ActionLabel pic="call" phrase="call" tone="own" />
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
