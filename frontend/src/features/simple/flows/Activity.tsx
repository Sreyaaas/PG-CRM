import { Fragment, useState } from 'react'
import {
  activityKind,
  useActivity,
  type ActivityItem,
  type ActivityKind,
} from '@/features/activity/api'
import { AllClear } from '../parts/AllClear'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { PRACTICE_ACTIVITY } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText } from '../voice/phrases'

const KIND_PIC: Record<ActivityKind, PicId> = {
  money: 'cash',
  expenses: 'expense',
  residents: 'tenant',
  rooms: 'room',
  complaints: 'complaint',
  staff: 'staff',
  other: 'activity',
}

/**
 * The owner's activity log: the latest changes by them and their staff, newest first, a day at a time. Each line
 * shows what kind of change it was (picture), who made it and when.
 */
export function Activity() {
  const { isPractice, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const query = useActivity({ limit: 40 })
  // Today and yesterday, read once when the screen opens, to title each day's group.
  const [[today, yesterday]] = useState(() => {
    const now = Date.now()
    return [now, now - 86_400_000].map((t) =>
      new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }),
    )
  })
  const rows: ActivityItem[] = isPractice
    ? PRACTICE_ACTIVITY
    : (query.data ?? [])

  if (!isPractice && query.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="activity" size="xl" />
      </div>
    )
  }

  const dayOf = (iso: string) =>
    new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  const dayTitle = (day: string) =>
    day === today
      ? getPhraseText('today', lang)
      : day === yesterday
        ? getPhraseText('yesterday', lang)
        : new Date(`${day}T00:00:00`).toLocaleDateString(`${lang}-IN`, {
            day: 'numeric',
            month: 'short',
          })
  const timeOf = (iso: string) =>
    new Date(iso).toLocaleTimeString(`${lang}-IN`, {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
    })

  return (
    <div
      data-testid="activity"
      className="-mx-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-1 py-1"
    >
      {rows.length === 0 && (
        <AllClear topic="activity" testId="activity-none" />
      )}
      {rows.map((item, i) => {
        const day = dayOf(item.at)
        const newDay = i === 0 || dayOf(rows[i - 1].at) !== day
        return (
          <Fragment key={item.id}>
            {newDay && (
              <span className="shrink-0 px-1 pt-1 text-base font-semibold text-muted">
                {dayTitle(day)}
              </span>
            )}
            <div
              data-testid={`activity-${item.id}`}
              className="flex min-h-16 shrink-0 items-center gap-3 rounded-card bg-surface px-3 py-2"
            >
              <Pic id={KIND_PIC[activityKind(item.entity_type)]} size="sm" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-base font-semibold leading-snug text-ink">
                  {item.summary}
                </span>
                <span className="sm-tabular text-sm text-muted">
                  {item.actor_name ?? getPhraseText('tenant', lang)} ·{' '}
                  {timeOf(item.at)}
                </span>
              </span>
            </div>
          </Fragment>
        )
      })}
    </div>
  )
}
