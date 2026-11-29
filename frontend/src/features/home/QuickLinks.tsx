import { BedDouble, ChevronRight, Contact, History, IndianRupee, Receipt, UserCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useActivity } from '@/features/activity/api'
import { ageLabel } from '@/features/complaints/api'
import type { HomeReport } from '@/features/home/api'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'

interface Tile {
  label: string
  to: string
  icon: ReactNode
  /** One short line under the label: today's figure for that screen. */
  note?: string
  /** Something is waiting there: the tile is tinted and shows the count. */
  badge?: number
}

/** The owner's most-used screens as big icon tiles, each with today's figure, instead of a row of small buttons. */
export function OwnerQuickLinks({ home }: { home: HomeReport | null }) {
  const staying = home ? home.beds.occupied + home.beds.on_notice : undefined
  const tiles: Tile[] = [
    {
      label: 'Bed board',
      to: '/owner/beds',
      icon: <BedDouble />,
      note: home ? (home.beds.vacant > 0 ? `${home.beds.vacant} free` : 'All full') : undefined,
    },
    {
      label: 'Dues & rent',
      to: home && home.overdue_count > 0 ? '/owner/money?filter=overdue' : '/owner/money',
      icon: <IndianRupee />,
      note: home ? (home.dues_paise > 0 ? `${formatINR(home.dues_paise)} due` : 'All paid') : undefined,
      badge: home?.overdue_count,
    },
    {
      label: 'Check-ins',
      to: '/owner/check-ins',
      icon: <UserCheck />,
      note: home ? (home.pending_checkins > 0 ? `${home.pending_checkins} waiting` : 'None waiting') : undefined,
      badge: home?.pending_checkins,
    },
    { label: 'Expenses', to: '/owner/expenses', icon: <Receipt />, note: 'Log & review' },
    {
      label: 'Residents',
      to: '/owner/residents',
      icon: <Contact />,
      note: staying != null ? `${staying} staying` : undefined,
    },
    { label: 'Activity', to: '/owner/activity', icon: <History />, note: 'Who did what' },
  ]

  return (
    <nav aria-label="Go to" className="grid grid-cols-3 gap-2.5 lg:grid-cols-6">
      {tiles.map((t) => {
        const waiting = (t.badge ?? 0) > 0
        return (
          <Link
            key={t.label}
            to={t.to}
            className={cn(
              'group relative flex min-h-[104px] flex-col justify-between gap-2 rounded-card border p-3 shadow-xs transition-colors active:scale-[0.98]',
              waiting
                ? 'border-[color-mix(in_oklab,var(--brand)_45%,var(--line))] bg-[color-mix(in_oklab,var(--brand)_8%,var(--surface))]'
                : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'flex size-10 items-center justify-center rounded-full [&_svg]:size-5',
                waiting ? 'bg-brand text-on-brand' : 'bg-surface-2 text-ink group-hover:bg-surface',
              )}
            >
              {t.icon}
            </span>
            {waiting && (
              <span className="absolute right-2.5 top-2.5 min-w-5 rounded-full bg-ink px-1.5 text-center text-[11.5px] font-bold leading-5 text-surface tabular-nums">
                {t.badge}
              </span>
            )}
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[14px] font-semibold leading-tight text-ink">{t.label}</span>
              {t.note && <span className="truncate text-[12px] leading-snug text-muted">{t.note}</span>}
            </span>
          </Link>
        )
      })}
    </nav>
  )
}

/** The latest change in one line, linking to the full Activity screen. */
export function LatestActivityLine() {
  const query = useActivity({ limit: 1 })
  const latest = query.data?.[0]
  if (!latest) return null
  return (
    <Link
      to="/owner/activity"
      className="flex min-h-12 items-center gap-3 rounded-card border border-line bg-surface px-3.5 py-2.5 shadow-xs transition-colors hover:bg-surface-2"
    >
      <History className="size-4 shrink-0 text-muted" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] text-ink">{latest.summary}</span>
        <span className="block text-[12px] text-muted">
          Latest activity · {latest.actor_name ?? 'Resident'} · {ageLabel(latest.at)}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden="true" />
    </Link>
  )
}
