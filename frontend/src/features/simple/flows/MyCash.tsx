import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCashLedger, type CashLedgerEntry } from '@/features/cash/useCash'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { PAGER_BTN } from '../parts/actionButton'
import { BigAmount } from '../parts/BigAmount'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { PRACTICE_CASH_LEDGER } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText } from '../voice/phrases'
import { sayAmount } from '../voice/speak'

const ENTRY_PIC: Record<CashLedgerEntry['type'], PicId> = {
  payment: 'cash',
  expense: 'expense',
  handover: 'owner',
}

/**
 * The caretaker's own cash: what they collected in cash, minus what they spent from it, minus what the owner has
 * already taken. The owner records each handover (the caretaker can't mark cash as given), so this screen only shows
 * the number and says who it goes to.
 */
export function MyCash() {
  const navigate = useNavigate()
  const { isPractice, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const ledgerQuery = useCashLedger()
  const ledger = isPractice ? PRACTICE_CASH_LEDGER : (ledgerQuery.data ?? null)
  const inHand = ledger?.in_hand_paise ?? 0

  useEffect(() => {
    if (ledger) void sayAmount(inHand)
  }, [ledger, inHand])

  if (!isPractice && ledgerQuery.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="my-cash" size="xl" />
      </div>
    )
  }

  const entries = (ledger?.entries ?? []).filter((e) => !e.voided).slice(0, 12)

  return (
    <div
      data-testid="my-cash"
      className="-mx-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1 pb-1"
    >
      <div className="flex shrink-0 flex-col items-center gap-2 pt-2">
        <Pic id="my-cash" size="xl" />
        <span data-testid="my-cash-amount">
          <BigAmount paise={inHand} tone={inHand > 0 ? 'default' : 'ok'} />
        </span>
        {inHand > 0 && (
          <span
            data-testid="my-cash-give-owner"
            className="flex items-center gap-2 text-muted"
          >
            <Pic id="owner" size="sm" />
            <span className="text-base font-semibold">
              {getPhraseText('give-owner', lang)}
            </span>
          </span>
        )}
        <button
          type="button"
          data-testid="my-cash-today"
          onClick={() => navigate('/caretaker/s/today')}
          className={PAGER_BTN}
        >
          <ActionLabel pic="close-day" phrase="close-day" />
        </button>
      </div>

      <CashEntries entries={entries} />
    </div>
  )
}

/** Cash in and out, newest first: tenant cash (+), spends and handovers to the owner (−). */
export function CashEntries({ entries }: { entries: CashLedgerEntry[] }) {
  if (entries.length === 0) return null
  return (
    <ul className="flex shrink-0 flex-col gap-2" data-testid="my-cash-entries">
      {entries.map((e) => (
        <li
          key={`${e.type}-${e.id}`}
          className="flex min-h-14 items-center gap-3 rounded-card bg-surface px-3 py-2"
        >
          <Pic id={ENTRY_PIC[e.type]} size="sm" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-base font-semibold text-ink">
              {e.description}
            </span>
            <span className="sm-tabular text-xs text-muted">
              {new Date(e.entry_at).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
              })}
            </span>
          </span>
          <span
            className={cn(
              'sm-tabular shrink-0 text-lg font-bold',
              e.amount_paise >= 0
                ? 'text-[var(--sm-ok)]'
                : 'text-[var(--sm-money-due)]',
            )}
          >
            {e.amount_paise >= 0 ? '+' : '−'}
            {formatINR(Math.abs(e.amount_paise))}
          </span>
        </li>
      ))}
    </ul>
  )
}
