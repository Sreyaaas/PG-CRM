import { useMemo, useState } from 'react'
import { BedDouble, History, IndianRupee, MessageSquareWarning, Receipt, UserRound, Users } from 'lucide-react'
import { Chip } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, LoadingRows, Notice, PageHeader } from '@/components/ui/misc'
import { usePropertiesQuery } from '@/features/properties/api'
import { cn } from '@/lib/utils'
import { type ActivityItem, type ActivityKind, activityKind, useActivity } from './api'

const PAGE = 50
const MAX = 200

type Filter = 'all' | 'money' | 'residents' | 'rooms' | 'complaints' | 'staff'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'money', label: 'Money' },
  { id: 'residents', label: 'Residents' },
  { id: 'rooms', label: 'Rooms' },
  { id: 'complaints', label: 'Complaints' },
  { id: 'staff', label: 'Staff' },
]

const KIND_STYLE: Record<ActivityKind, { icon: React.ReactNode; tint: string }> = {
  money: { icon: <IndianRupee />, tint: 'bg-success-soft text-success-ink' },
  expenses: { icon: <Receipt />, tint: 'bg-warning-soft text-warning-ink' },
  residents: { icon: <UserRound />, tint: 'bg-info-soft text-info-ink' },
  rooms: { icon: <BedDouble />, tint: 'bg-brand-soft text-brand-ink' },
  complaints: { icon: <MessageSquareWarning />, tint: 'bg-danger-soft text-danger-ink' },
  staff: { icon: <Users />, tint: 'bg-surface-2 text-ink' },
  other: { icon: <History />, tint: 'bg-surface-2 text-ink' },
}

function matches(filter: Filter, item: ActivityItem): boolean {
  if (filter === 'all') return true
  const kind = activityKind(item.entity_type)
  return filter === 'money' ? kind === 'money' || kind === 'expenses' : kind === filter
}

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

function dayTitle(d: Date): string {
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (dayKey(d) === dayKey(today)) return 'Today'
  if (dayKey(d) === dayKey(yesterday)) return 'Yesterday'
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(d.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : {}),
  })
}

function timeOf(d: Date): string {
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
}

/** Owner only. Everything you and your staff changed, newest first, a day at a time. */
export function ActivityPage() {
  const [limit, setLimit] = useState(PAGE)
  const [filter, setFilter] = useState<Filter>('all')
  const [propertyId, setPropertyId] = useState<string | null>(null)
  const properties = usePropertiesQuery()
  const props = Array.isArray(properties.data) ? properties.data : []
  const query = useActivity({ limit, propertyId })
  const rows = useMemo(() => query.data ?? [], [query.data])

  const days = useMemo(() => {
    const out: { key: string; title: string; items: ActivityItem[] }[] = []
    for (const item of rows) {
      if (!matches(filter, item)) continue
      const d = new Date(item.at)
      const key = dayKey(d)
      const last = out[out.length - 1]
      if (last?.key === key) last.items.push(item)
      else out.push({ key, title: dayTitle(d), items: [item] })
    }
    return out
  }, [rows, filter])

  const canLoadMore = rows.length >= limit && limit < MAX

  return (
    <div className="flex flex-col gap-5">
      <PageHeader back={{ to: '/owner', label: 'Today' }} title="Activity" description="Everything you and your staff changed" />

      <div className="flex flex-col gap-2">
        {props.length > 1 && (
          <div role="group" aria-label="Building" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
            <Chip pressed={propertyId === null} onClick={() => setPropertyId(null)}>
              All buildings
            </Chip>
            {props.map((p) => (
              <Chip key={p.id} pressed={propertyId === p.id} onClick={() => setPropertyId(p.id)}>
                {p.name}
              </Chip>
            ))}
          </div>
        )}
        <div role="group" aria-label="Kind of change" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
          {FILTERS.map((f) => (
            <Chip key={f.id} pressed={filter === f.id} onClick={() => setFilter(f.id)}>
              {f.label}
            </Chip>
          ))}
        </div>
      </div>

      {query.isError && (
        <Notice role="alert">{query.error instanceof Error ? query.error.message : 'Unable to load activity.'}</Notice>
      )}

      {query.isLoading ? (
        <Card>
          <LoadingRows label="Loading activity…" rows={5} />
        </Card>
      ) : days.length === 0 && !query.isError ? (
        <Card>
          <EmptyState>{filter === 'all' ? 'Nothing has happened yet.' : 'Nothing of this kind yet.'}</EmptyState>
        </Card>
      ) : (
        days.map((day) => (
          <section key={day.key} aria-label={day.title} className="flex flex-col gap-2">
            <h2 className="px-1 text-[12px] font-semibold uppercase tracking-[0.04em] text-subtle">{day.title}</h2>
            <Card className="overflow-hidden">
              <ol className="relative">
                {day.items.map((item, i) => {
                  const kind = KIND_STYLE[activityKind(item.entity_type)]
                  const at = new Date(item.at)
                  return (
                    <li key={item.id} className="relative flex gap-3 px-4 py-3 sm:px-5">
                      {/* the timeline rail between icons */}
                      {i < day.items.length - 1 && (
                        <span aria-hidden="true" className="absolute bottom-0 left-[35px] top-[52px] w-px bg-line sm:left-[39px]" />
                      )}
                      <span
                        aria-hidden="true"
                        className={cn('relative flex size-9 shrink-0 items-center justify-center rounded-full [&_svg]:size-[17px]', kind.tint)}
                      >
                        {kind.icon}
                      </span>
                      <div className="min-w-0 flex-1 pt-0.5">
                        <p className="text-[14.5px] leading-snug text-ink">{item.summary}</p>
                        <p className="mt-0.5 text-[12.5px] text-muted">
                          {item.actor_name ?? 'Resident (QR form)'} · <time dateTime={item.at}>{timeOf(at)}</time>
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ol>
            </Card>
          </section>
        ))
      )}

      {canLoadMore && (
        <Button type="button" variant="secondary" disabled={query.isFetching} onClick={() => setLimit((l) => Math.min(l + PAGE, MAX))}>
          {query.isFetching ? 'Loading…' : 'Show older'}
        </Button>
      )}
      {!canLoadMore && rows.length >= MAX && (
        <p className="text-center text-[12.5px] text-subtle">Showing the latest {MAX} changes.</p>
      )}
    </div>
  )
}
