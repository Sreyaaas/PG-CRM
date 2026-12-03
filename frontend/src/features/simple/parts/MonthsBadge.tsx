import { CalendarDays } from 'lucide-react'

/** Months of rent still unpaid, shown when it is more than one: a calendar and the number. */
export function MonthsBadge({
  months,
  testId,
}: {
  months: number
  testId?: string
}) {
  if (months < 2) return null
  return (
    <span
      data-testid={testId}
      aria-label={`${months} months`}
      className="inline-flex w-fit shrink-0 items-center gap-1 rounded-full bg-[var(--sm-money-due-bg)] px-2 py-0.5 text-[var(--sm-money-due)]"
    >
      <CalendarDays className="size-4" aria-hidden="true" />
      <span className="sm-tabular text-sm font-bold">{months}</span>
    </span>
  )
}
