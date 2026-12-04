import { useNavigate } from 'react-router-dom'
import { useExpensesQuery } from '@/features/expenses/api'
import { getTodayIST } from '@/features/residents/api'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN } from '../parts/actionButton'
import { AllClear } from '../parts/AllClear'
import { BigAmount } from '../parts/BigAmount'
import { Pic } from '../pics/Pic'
import { PICTURES, type PicId } from '../pics/pictures'
import { PRACTICE_SPENDS } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText } from '../voice/phrases'

export interface SpendRow {
  id: string
  category: string
  amount_paise: number
  expense_date: string
  bill_mode: 'has_bill' | 'no_bill'
  paid_from: 'caretaker_cash' | 'owner_direct'
}

function categoryPic(category: string): PicId {
  const id = `e-${category}`
  return id in PICTURES ? (id as PicId) : 'e-other'
}

/**
 * The owner's spends this month, newest first: what for (picture), the day, who paid (owner or caretaker) and the
 * amount; a spend without a bill is marked. "New spend" logs one the owner paid themselves.
 */
export function Spends() {
  const navigate = useNavigate()
  const { isPractice, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const query = useExpensesQuery({ enabled: !isPractice })
  const monthStart = `${getTodayIST().slice(0, 7)}-01`

  const all: SpendRow[] = isPractice
    ? PRACTICE_SPENDS
    : (Array.isArray(query.data) ? query.data : []).filter((e) => !e.voided_at)
  const rows = all
    .filter((e) => e.expense_date >= monthStart)
    .sort((a, b) => b.expense_date.localeCompare(a.expense_date))
  const total = rows.reduce((n, e) => n + e.amount_paise, 0)

  if (!isPractice && query.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="spends" size="xl" />
      </div>
    )
  }

  const dateText = (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString(`${lang}-IN`, {
      day: 'numeric',
      month: 'short',
    })

  return (
    <div data-testid="spends" className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 flex-col items-center gap-1">
        <span className="text-base font-semibold text-muted">
          {getPhraseText('this-month', lang)}
        </span>
        <span data-testid="spends-total">
          <BigAmount paise={total} />
        </span>
      </div>

      <div className="-mx-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-1 py-1">
        {rows.length === 0 && <AllClear topic="spends" testId="spends-none" />}
        {rows.map((e) => (
          <div
            key={e.id}
            data-testid={`spend-${e.id}`}
            className="flex min-h-16 shrink-0 items-center gap-3 rounded-card bg-surface px-3 py-2"
          >
            <Pic id={categoryPic(e.category)} size="sm" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="sm-tabular text-base font-semibold text-muted">
                {dateText(e.expense_date)}
              </span>
              <span className="flex items-center gap-1">
                <Pic
                  id={e.paid_from === 'owner_direct' ? 'owner' : 'caretaker'}
                  size="sm"
                  variant="bare"
                  className="!size-5"
                />
                {e.bill_mode === 'no_bill' && (
                  <span
                    data-testid={`spend-no-bill-${e.id}`}
                    aria-label="No bill"
                    className="relative"
                  >
                    <Pic
                      id="bill-photo"
                      size="sm"
                      variant="bare"
                      className="!size-5 opacity-50"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1/2 h-0.5 w-5 -rotate-45 bg-[var(--sm-cancel)]"
                    />
                  </span>
                )}
              </span>
            </span>
            <span className="sm-tabular shrink-0 text-lg font-bold text-ink">
              {formatINR(e.amount_paise)}
            </span>
          </div>
        ))}
      </div>

      <button
        type="button"
        data-testid="spends-add"
        onClick={() => navigate('/owner/s/expense')}
        className={cn(ACTION_BTN, 'w-full shrink-0 bg-surface')}
      >
        <ActionLabel pic="add" phrase="add-spend" />
      </button>
    </div>
  )
}
