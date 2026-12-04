import { useAuth } from '@/features/auth/AuthContext'
import { useCashLedger, useMyDay } from '@/features/cash/useCash'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN } from '../parts/actionButton'
import { BigAmount } from '../parts/BigAmount'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { PRACTICE_CASH_LEDGER, PRACTICE_DAY } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText } from '../voice/phrases'

/**
 * The caretaker's day, at the end of it: cash taken today, UPI they logged today, what they paid from their cash, and
 * all the cash they hold for the owner. One button sends this to the owner on WhatsApp.
 */
export function CloseDay() {
  const { session, membership } = useAuth()
  const { isPractice, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const me = session?.me
  const { payments, expenses } = useMyDay(
    isPractice ? '' : (membership?.org_id ?? ''),
    me?.id,
  )
  const ledgerQuery = useCashLedger()

  const pay = isPractice ? PRACTICE_DAY.payments : (payments.data ?? [])
  const exp = isPractice ? PRACTICE_DAY.expenses : (expenses.data ?? [])
  const inHand = isPractice
    ? PRACTICE_CASH_LEDGER.in_hand_paise
    : (ledgerQuery.data?.in_hand_paise ?? 0)
  const loading =
    !isPractice &&
    (payments.isLoading || expenses.isLoading || ledgerQuery.isLoading)

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="close-day" size="xl" />
      </div>
    )
  }

  const sum = (xs: { amount_paise: number }[]) =>
    xs.reduce((n, x) => n + x.amount_paise, 0)
  const cash = pay.filter((p) => p.method === 'cash')
  const digital = pay.filter((p) => p.method !== 'cash')
  const spent = exp.filter((e) => e.paid_from === 'caretaker_cash')
  const rows: { id: string; pic: PicId; count: number; paise: number }[] = [
    { id: 'cash', pic: 'cash', count: cash.length, paise: sum(cash) },
    { id: 'upi', pic: 'upi-qr', count: digital.length, paise: sum(digital) },
    { id: 'spent', pic: 'expense', count: spent.length, paise: sum(spent) },
  ]
  const today = new Date().toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  const summary = [
    `Day close · ${today}`,
    me?.full_name ? `Caretaker: ${me.full_name}` : null,
    `Cash collected: ${formatINR(rows[0].paise)} (${rows[0].count})`,
    `UPI / bank logged: ${formatINR(rows[1].paise)} (${rows[1].count})`,
    `Paid from my cash: ${formatINR(rows[2].paise)}`,
    `Cash in hand to give you: ${formatINR(inHand)}`,
  ]
    .filter(Boolean)
    .join('\n')

  return (
    <div
      data-testid="close-day"
      className="flex flex-1 flex-col justify-between gap-3"
    >
      <div className="flex flex-col items-center gap-1">
        <span className="flex items-center gap-2 text-base font-semibold text-muted">
          <Pic id="owner" size="sm" variant="bare" className="!size-6" />
          {getPhraseText('give-owner', lang)}
        </span>
        <span data-testid="close-day-in-hand">
          <BigAmount paise={inHand} />
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-center text-base font-semibold text-muted">
          {getPhraseText('today', lang)}
        </span>
        {rows.map((r) => (
          <div
            key={r.id}
            data-testid={`close-day-${r.id}`}
            className="flex min-h-16 items-center gap-3 rounded-card bg-surface px-3 py-2"
          >
            <Pic id={r.pic} size="sm" />
            <span className="sm-tabular min-w-0 flex-1 text-base font-semibold text-muted">
              × {r.count}
            </span>
            <span
              className={cn(
                'sm-tabular shrink-0 text-xl font-bold',
                r.id === 'spent' ? 'text-[var(--sm-money-due)]' : 'text-ink',
              )}
            >
              {r.id === 'spent' && r.paise > 0 ? '−' : ''}
              {formatINR(r.paise)}
            </span>
          </div>
        ))}
      </div>

      <a
        href={`https://wa.me/?text=${encodeURIComponent(summary)}`}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="close-day-send"
        className={cn(
          ACTION_BTN,
          'w-full !border-transparent bg-[var(--sm-whatsapp)]',
        )}
      >
        <ActionLabel pic="whatsapp" phrase="send-owner" tone="white" />
      </a>
    </div>
  )
}
