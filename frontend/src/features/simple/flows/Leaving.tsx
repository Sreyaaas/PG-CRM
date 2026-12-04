import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import { daysUntilIST } from '@/features/home/useBoards'
import { AllClear } from '../parts/AllClear'
import { Pic } from '../pics/Pic'
import { useSimpleMode } from '../simpleMode'
import { useSimpleBoards } from '../useSimpleBoards'
import { getPhraseText } from '../voice/phrases'
import { speak } from '../voice/speak'
import { ActionLabel } from '../parts/ActionLabel'
import { PAGER_BTN } from '../parts/actionButton'

export function Leaving() {
  const { boards, isLoading } = useSimpleBoards()
  const { prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const navigate = useNavigate()
  const { membership } = useAuth()
  const base = membership?.role === 'owner' ? '/owner' : '/caretaker'
  const [index, setIndex] = useState(0)

  const leavingBeds = boards
    .flatMap((b) => b.beds)
    .filter((b) => b.is_active && b.status === 'on_notice')
    .sort((a, b) =>
      (a.stay?.expected_vacate_date ?? '9999-99-99').localeCompare(
        b.stay?.expected_vacate_date ?? '9999-99-99',
      ),
    )

  const current = leavingBeds[index] ?? leavingBeds[0]
  const tenant = current?.stay?.resident ?? null
  const vacateDate = current?.stay?.expected_vacate_date ?? null
  const daysLeft = vacateDate ? Math.max(0, daysUntilIST(vacateDate)) : null

  useEffect(() => {
    if (daysLeft !== null) {
      void speak('days-left', { days: daysLeft })
    }
  }, [daysLeft, index])

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="bed-leaving" size="xl" />
      </div>
    )
  }

  if (!current) {
    return (
      <AllClear topic="bed-leaving" testId="simple-leaving-empty" />
    )
  }

  // The leaving date in the owner's language ("6 Dec", "6 ಡಿಸೆಂ"), next to how many days are left.
  const dateText = vacateDate
    ? new Intl.DateTimeFormat(`${lang}-IN`, { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(
        new Date(`${vacateDate}T00:00:00+05:30`),
      )
    : null

  return (
    <div data-testid="simple-leaving" className="flex flex-1 flex-col items-center justify-center gap-6 py-2">
      {/* Tap the person to open their card: call them, see what they owe, mark them moved out. */}
      <button
        type="button"
        data-testid="leaving-open-tenant"
        disabled={!tenant}
        onClick={() => tenant && navigate(`${base}/s/tenant/${tenant.id}`)}
        className="sm-press flex flex-col items-center gap-3 rounded-card px-3 py-1"
      >
        <Pic id="bed-leaving" size="xl" />
        <span className="sm-room-number">
          {current.roomLabel}-{current.label}
        </span>
        {tenant && (
          <span data-testid="leaving-name" className="text-center text-xl font-semibold text-ink">
            {tenant.full_name}
          </span>
        )}
      </button>

      <div className="sm-card flex min-w-56 flex-col items-center gap-2 px-6 pb-4 text-ink">
        {dateText && (
          <span className="flex items-center gap-2 text-lg font-semibold text-muted">
            <Pic id="calendar" size="sm" variant="bare" className="!size-6 !text-muted" />
            {dateText}
          </span>
        )}
        {daysLeft !== null && (
          <span data-testid="leaving-days-left" className="sm-tabular text-3xl font-bold text-[var(--sm-bed-leaving)]">
            {getPhraseText('days-left', lang, { days: daysLeft })}
          </span>
        )}
      </div>

      {leavingBeds.length > 1 && (
        <button
          type="button"
          data-testid="leaving-next"
          onClick={() => setIndex((i) => (i + 1) % leavingBeds.length)}
          className={PAGER_BTN}
        >
          <ActionLabel pic="more" phrase="next" />
        </button>
      )}
    </div>
  )
}
