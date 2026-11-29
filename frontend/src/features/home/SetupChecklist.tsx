import { Check, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import type { SetupStep } from './api'

/** Where each first-run step is done. `firstPropertyId` points the building steps at the first building. */
function stepLink(key: SetupStep['key'], firstPropertyId: string | undefined): string {
  switch (key) {
    case 'property':
      return '/owner/properties/new'
    case 'rooms':
      return firstPropertyId ? `/owner/properties/${firstPropertyId}/rooms` : '/owner/properties'
    case 'upi':
      return firstPropertyId ? `/owner/properties/${firstPropertyId}` : '/owner/properties'
    case 'resident':
      return firstPropertyId ? `/owner/properties/${firstPropertyId}/poster` : '/owner/properties'
    case 'caretaker':
      return '/owner/staff'
  }
}

const HINTS: Record<SetupStep['key'], string> = {
  property: 'Name, area and rent due day. Everything else has a sensible default.',
  rooms: 'Create a whole floor at once with the bulk generator.',
  upi: 'Scan your Soundbox QR once. Rent goes straight to you, 0% fees.',
  resident: 'Print the reception poster. Residents scan it and fill their own form.',
  caretaker: 'Optional. Skip it if you run the desk yourself.',
}

/**
 * First-run guide on the owner's Today screen (Gridle-style: one action per step, visible progress).
 * Computed from data by GET /home; disappears once every required step is done.
 */
export function SetupChecklist({ steps, firstPropertyId }: { steps: SetupStep[]; firstPropertyId?: string }) {
  const required = steps.filter((s) => !s.optional)
  const doneCount = required.filter((s) => s.done).length
  if (required.length === 0 || doneCount === required.length) return null
  const next = steps.find((s) => !s.done && !s.optional) ?? steps.find((s) => !s.done)
  const pct = Math.round((doneCount / required.length) * 100)

  return (
    <Card aria-label="Get set up" className="overflow-hidden border-[color-mix(in_oklab,var(--brand)_40%,var(--line))]">
      <div className="flex flex-col gap-2 bg-brand-soft px-4 pb-3.5 pt-4 sm:px-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[16px] font-bold tracking-[-0.01em] text-ink">Get set up</h2>
          <span className="text-[13px] font-semibold text-brand-ink tabular-nums">
            {doneCount} of {required.length} done
          </span>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--brand)_18%,var(--surface))]"
          role="progressbar"
          aria-label="Setup progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
        >
          <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <ol className="flex flex-col divide-y divide-line">
        {steps.map((s, i) => {
          const isNext = next?.key === s.key
          return (
            <li key={s.key}>
              <Link
                to={stepLink(s.key, firstPropertyId)}
                aria-label={`${s.label}${s.done ? ' (done)' : ''}`}
                className={cn(
                  'flex min-h-15 items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2 active:bg-surface-2 sm:px-5',
                  s.done && 'opacity-70',
                )}
              >
                <span
                  className={cn(
                    'inline-flex size-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold tabular-nums',
                    s.done
                      ? 'bg-success-soft text-success-ink'
                      : isNext
                        ? 'bg-brand text-on-brand'
                        : 'border border-line-strong text-muted',
                  )}
                >
                  {s.done ? <Check className="size-4" strokeWidth={3} aria-hidden="true" /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      'block text-[14.5px] font-semibold',
                      s.done ? 'text-muted line-through decoration-1' : 'text-ink',
                    )}
                  >
                    {s.label}
                    {s.optional && !s.done && <span className="ml-1.5 font-normal text-muted">(optional)</span>}
                  </span>
                  {isNext && <span className="block text-[13px] text-muted">{HINTS[s.key]}</span>}
                </span>
                {!s.done && <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden="true" />}
              </Link>
            </li>
          )
        })}
      </ol>
    </Card>
  )
}
