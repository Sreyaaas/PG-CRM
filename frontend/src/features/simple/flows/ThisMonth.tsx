import { useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  isDashboard,
  monthPeriod,
  sumPnl,
  useDashboardQuery,
} from '@/features/dashboard/api'
import { isHomeReport, useHomeQuery } from '@/features/home/api'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { BigAmount } from '../parts/BigAmount'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { PRACTICE_HOME, PRACTICE_MONTH } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText } from '../voice/phrases'
import { sayAmount, speak, type PhraseKey } from '../voice/speak'

/**
 * The owner's month in one screen: money that came in (confirmed: cash and UPI seen in a statement), what was spent,
 * and what is left, with rent still due under it. Anything that needs the owner's eye (UPI not yet in a statement,
 * a no-bill expense) is a button straight to that check.
 */
export function ThisMonth() {
  const navigate = useNavigate()
  const { isPractice, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const [period] = useState(() => monthPeriod('this'))
  const dashboardQuery = useDashboardQuery(isPractice ? null : period)
  const homeQuery = useHomeQuery()

  let month: typeof PRACTICE_MONTH | null = null
  if (isPractice) month = PRACTICE_MONTH
  else if (isDashboard(dashboardQuery.data)) {
    const sum = sumPnl(dashboardQuery.data.pnl)
    const a = dashboardQuery.data.attention
    month = {
      collected_paise: sum.collected,
      provisional_paise: sum.provisional,
      expenses_paise: sum.expenses,
      net_paise: sum.net,
      upi_to_check: a.provisional_payments_older_than_3_days,
      expenses_to_check: a.flagged_expenses_unreviewed,
    }
  }
  const home = isPractice
    ? PRACTICE_HOME
    : isHomeReport(homeQuery.data)
      ? homeQuery.data
      : null

  if (!month) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <Pic id="this-month" size="xl" />
        {dashboardQuery.isError && (
          <span className="text-center text-base font-semibold text-muted">
            {dashboardQuery.error.message}
          </span>
        )}
      </div>
    )
  }

  const monthName = new Intl.DateTimeFormat(`${lang}-IN`, {
    month: 'long',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(`${period.from}T00:00:00+05:30`))

  const lines: {
    key: PhraseKey
    pic: PicId
    paise: number
    tone: string
    testId: string
  }[] = [
    {
      key: 'money-in',
      pic: 'collect-rent',
      paise: month.collected_paise,
      tone: 'text-[var(--sm-ok)]',
      testId: 'month-in',
    },
    {
      key: 'money-out',
      pic: 'expense',
      paise: month.expenses_paise,
      tone: 'text-[var(--sm-money-due)]',
      testId: 'month-out',
    },
  ]
  if (home) {
    lines.push({
      key: 'money-due',
      pic: 'money-due',
      paise: home.dues_paise,
      tone: 'text-ink',
      testId: 'month-due',
    })
  }

  const checks: {
    id: string
    pic: PicId
    phrase: PhraseKey
    count: number
    amount?: number
    to: string
  }[] = []
  if (month.provisional_paise > 0 || month.upi_to_check > 0) {
    checks.push({
      id: 'upi',
      pic: 'upi-check',
      phrase: 'upi-check',
      count: month.upi_to_check,
      amount: month.provisional_paise,
      to: '/owner/s/upi',
    })
  }
  if (month.expenses_to_check > 0) {
    checks.push({
      id: 'expense',
      pic: 'expense',
      phrase: 'expense-check',
      count: month.expenses_to_check,
      to: '/owner/s/approvals',
    })
  }

  return (
    <div
      data-testid="this-month"
      className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-1"
    >
      <span className="shrink-0 text-center text-xl font-semibold text-ink">
        {monthName}
      </span>

      <button
        type="button"
        data-testid="month-left"
        onClick={() =>
          void speak('left-over').then(() => sayAmount(month.net_paise))
        }
        className="sm-card sm-press flex shrink-0 flex-col items-center gap-1 px-6 pb-3"
        style={
          {
            '--card-paint':
              month.net_paise >= 0 ? 'var(--sm-ok)' : 'var(--sm-money-due)',
          } as CSSProperties
        }
      >
        <span className="text-base font-semibold text-muted">
          {getPhraseText('left-over', lang)}
        </span>
        <BigAmount
          paise={month.net_paise}
          tone={month.net_paise >= 0 ? 'ok' : 'danger'}
          interactive={false}
        />
      </button>

      <dl className="w-full shrink-0 divide-y divide-line rounded-card bg-surface px-4">
        {lines.map((l) => (
          <div
            key={l.key}
            data-testid={l.testId}
            className="flex items-center gap-3 py-2.5"
          >
            <Pic id={l.pic} size="sm" />
            <dt className="min-w-0 flex-1 truncate text-base font-semibold text-muted">
              {getPhraseText(l.key, lang)}
            </dt>
            <dd className={cn('sm-tabular shrink-0 text-lg font-bold', l.tone)}>
              {formatINR(l.paise)}
            </dd>
          </div>
        ))}
      </dl>

      {checks.length > 0 && (
        <div className="flex shrink-0 flex-col gap-2">
          <span className="text-base font-semibold text-muted">
            {getPhraseText('to-check', lang)}
          </span>
          {checks.map((c) => (
            <button
              key={c.id}
              type="button"
              data-testid={`month-check-${c.id}`}
              onClick={() => navigate(c.to)}
              className="sm-press flex min-h-16 items-center gap-3 rounded-card border-2 border-[var(--sm-bed-leaving)] bg-surface px-4 py-2 text-left"
            >
              <Pic id={c.pic} size="sm" />
              <span className="min-w-0 flex-1 truncate text-base font-semibold text-ink">
                {getPhraseText(c.phrase, lang)}
              </span>
              {c.amount !== undefined && c.amount > 0 && (
                <span className="sm-tabular shrink-0 text-base font-bold text-muted">
                  {formatINR(c.amount)}
                </span>
              )}
              {c.count > 0 && (
                <span className="sm-tabular flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--sm-bed-leaving)] text-base font-bold text-[var(--sm-on-status)]">
                  {c.count}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
