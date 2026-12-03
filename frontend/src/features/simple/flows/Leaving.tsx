import { useEffect, useState } from 'react'
import { daysUntilIST } from '@/features/home/useBoards'
import { Pic } from '../pics/Pic'
import { useSimpleBoards } from '../useSimpleBoards'
import { speak } from '../voice/speak'

export function Leaving() {
  const { boards, isLoading } = useSimpleBoards()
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
      <div data-testid="simple-leaving-empty" className="flex flex-1 flex-col items-center justify-center gap-4">
        <Pic id="bed-leaving" size="xl" />
      </div>
    )
  }

  const dayOfMonth = vacateDate ? Number(vacateDate.slice(8, 10)) : null

  return (
    <div data-testid="simple-leaving" className="flex flex-1 flex-col items-center justify-between gap-4 py-2">
      <div className="flex flex-col items-center gap-3">
        <Pic id="bed-leaving" size="xl" />
        <div className="flex items-center gap-3">
          <Pic id="room" size="md" />
          <span className="sm-room-number text-ink">
            {current.roomLabel}-{current.label}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-6 rounded-3xl border-2 border-orange-500 bg-orange-50 px-6 py-4 text-orange-900">
        <div className="flex flex-col items-center">
          <Pic id="calendar" size="md" />
          {dayOfMonth !== null && <span className="sm-room-number">{dayOfMonth}</span>}
        </div>
        {daysLeft !== null && (
          <div data-testid="leaving-days-left" className="flex flex-col items-center">
            <span className="sm-amount">{daysLeft}</span>
            <span className="text-sm font-bold">{daysLeft === 1 ? 'day' : 'days'}</span>
          </div>
        )}
      </div>

      {leavingBeds.length > 1 ? (
        <button
          type="button"
          data-testid="leaving-next"
          onClick={() => setIndex((i) => (i + 1) % leavingBeds.length)}
          className="flex min-h-16 min-w-28 items-center justify-center rounded-2xl border-2 border-line bg-surface px-6 shadow-sm active:scale-95"
        >
          <Pic id="more" size="md" />
        </button>
      ) : (
        <div />
      )}
    </div>
  )
}
