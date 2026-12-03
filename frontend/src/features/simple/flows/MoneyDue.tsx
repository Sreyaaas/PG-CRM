import { useEffect, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { Users } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { useDuesQuery, type DueRow } from '@/features/dues/api'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'
import { AllClear } from '../parts/AllClear'
import { BigAmount } from '../parts/BigAmount'
import { MonthsBadge } from '../parts/MonthsBadge'
import { Pic } from '../pics/Pic'
import { PRACTICE_DUES } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { sayAmount } from '../voice/speak'

/**
 * Everyone who owes rent, most overdue first: bed, name, months unpaid and the fixed amount, with the total at the
 * top. Tap a person to remind them (WhatsApp, call) or, for the caretaker, to collect, with nothing to type.
 */
export function MoneyDue() {
  const { isPractice } = useSimpleMode()
  const { membership } = useAuth()
  const isCaretaker = membership?.role !== 'owner'
  const base = isCaretaker ? '/caretaker' : '/owner'
  const navigate = useNavigate()
  const duesQuery = useDuesQuery(null)
  const [pickedId, setPickedId] = useState<string | null>(null)

  const dues: DueRow[] = isPractice
    ? PRACTICE_DUES
    : Array.isArray(duesQuery.data)
      ? duesQuery.data
      : []
  const current = dues.find((d) => d.resident_id === pickedId) ?? null
  const total = dues.reduce((sum, d) => sum + d.outstanding_paise, 0)

  useEffect(() => {
    if (current) void sayAmount(current.outstanding_paise)
  }, [current])

  if (!isPractice && duesQuery.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="money-due" size="xl" />
      </div>
    )
  }

  if (dues.length === 0) {
    return <AllClear topic="money-due" testId="simple-due-empty" />
  }

  if (!current) {
    return (
      <div
        data-testid="simple-due-list"
        className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-1"
      >
        <div
          data-testid="due-total"
          className="sm-card flex shrink-0 items-center justify-between gap-3 px-4 py-3"
          style={{ '--card-paint': 'var(--sm-money-due)' } as CSSProperties}
        >
          <span className="sm-tabular text-[28px] font-bold leading-tight text-[var(--sm-money-due)]">
            {formatINR(total)}
          </span>
          <span className="flex items-center gap-1.5 text-lg font-semibold text-muted">
            <Users className="size-5" aria-hidden="true" />
            <span className="sm-tabular">{dues.length}</span>
          </span>
        </div>
        {dues.map((d) => (
          <button
            key={d.resident_id}
            type="button"
            data-testid={`due-person-${d.resident_id}`}
            onClick={() => setPickedId(d.resident_id)}
            className="sm-press flex min-h-20 shrink-0 items-center gap-3 rounded-card bg-surface px-4 py-3 text-left"
          >
            {d.bed_label && (
              <span className="sm-room-number shrink-0">{d.bed_label}</span>
            )}
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="truncate text-lg font-semibold text-ink">
                {d.full_name}
              </span>
              <MonthsBadge
                months={d.unpaid_months}
                testId={`due-months-${d.resident_id}`}
              />
            </span>
            <span
              className={cn(
                'sm-tabular shrink-0 text-lg font-bold',
                d.days_overdue > 0 ? 'text-[var(--sm-money-due)]' : 'text-ink',
              )}
            >
              {formatINR(d.outstanding_paise)}
            </span>
          </button>
        ))}
      </div>
    )
  }

  return (
    <div
      data-testid="simple-due"
      className="flex flex-1 flex-col items-center justify-between gap-3 py-2"
    >
      <button
        type="button"
        data-testid="due-open-tenant"
        onClick={() => navigate(`${base}/s/tenant/${current.resident_id}`)}
        className="sm-press flex flex-col items-center gap-2 rounded-card px-3 py-1"
      >
        <Pic id="money-due" size="lg" />
        {current.bed_label && (
          <span data-testid="due-bed-label" className="sm-room-number">
            {current.bed_label}
          </span>
        )}
        <span
          data-testid="due-name"
          className="text-center text-xl font-semibold text-ink"
        >
          {current.full_name}
        </span>
      </button>

      <div
        className="sm-card flex flex-col items-center gap-3 px-6 pb-4"
        style={{ '--card-paint': 'var(--sm-money-due)' } as CSSProperties}
      >
        <BigAmount paise={current.outstanding_paise} tone="danger" />
        <div className="flex items-center gap-3">
          {current.days_overdue > 0 && (
            <span className="flex items-center gap-2 text-[var(--sm-money-due)]">
              <Pic id="late-fee" size="sm" />
              <span
                data-testid="due-days-late"
                className="sm-tabular text-2xl font-bold"
              >
                {current.days_overdue}
              </span>
            </span>
          )}
          <MonthsBadge months={current.unpaid_months} testId="due-months" />
        </div>
      </div>

      <div className="flex w-full flex-col items-center gap-3">
        {isCaretaker && (
          <button
            type="button"
            data-testid="due-collect"
            onClick={() =>
              navigate(`/caretaker/s/collect?resident=${current.resident_id}`)
            }
            className={cn(
              ACTION_BTN,
              'w-full !border-transparent bg-[var(--sm-ok)]',
            )}
          >
            <ActionLabel pic="collect-rent" phrase="collect" tone="white" />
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
        <button
          type="button"
          data-testid="due-back-to-list"
          onClick={() => setPickedId(null)}
          className={cn(PAGER_BTN, 'self-start')}
        >
          <ActionLabel pic="back" phrase="back" />
        </button>
      </div>
    </div>
  )
}
