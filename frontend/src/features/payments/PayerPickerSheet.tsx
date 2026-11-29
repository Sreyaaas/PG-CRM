import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Money } from '@/components/Money'
import { Badge } from '@/components/ui/badge'
import { Sheet } from '@/components/ui/sheet'
import { Avatar, EmptyState, ListRow, LoadingRows } from '@/components/ui/misc'
import type { DueRow } from '@/features/dues/api'
import { useResidentsList } from '@/features/residents/api'

export interface Payer {
  residentId: string
  name: string
  outstandingPaise: number
}

/**
 * "Who is paying?" The first step of Log payment from the + button: search by name, room, bed or phone,
 * residents who owe shown first with the amount, one tap opens the payment sheet with it prefilled.
 */
export function PayerPickerSheet({
  open,
  onClose,
  onPick,
  dues,
}: {
  open: boolean
  onClose: () => void
  onPick: (payer: Payer) => void
  dues: DueRow[]
}) {
  const [q, setQ] = useState('')
  const residents = useResidentsList('current', '', open)
  const owed = useMemo(() => new Map(dues.map((d) => [d.resident_id, d])), [dues])

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    const digits = term.replace(/\D/g, '')
    const list = (Array.isArray(residents.data) ? residents.data : []).filter((r) => {
      if (!term) return true
      return (
        r.full_name.toLowerCase().includes(term) ||
        (r.bed_label ?? '').toLowerCase().startsWith(term) ||
        (r.room_label ?? '').toLowerCase().startsWith(term) ||
        (digits.length >= 3 && r.phone.includes(digits))
      )
    })
    const due = (id: string, fallback: number) => owed.get(id)?.outstanding_paise ?? fallback
    return list.sort((a, b) => due(b.id, b.outstanding_paise) - due(a.id, a.outstanding_paise))
  }, [residents.data, q, owed])

  if (!open) return null
  return (
    <Sheet open={open} onClose={onClose} title="Who is paying?" description="Search by name, room, bed or phone.">
      <div className="sticky top-0 z-10 -mx-4 bg-surface px-4 pb-3 pt-1 sm:-mx-5 sm:px-5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            inputMode="search"
            enterKeyHint="search"
            data-autofocus
            aria-label="Find the resident who is paying"
            placeholder="Name, room, bed or phone"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="h-11 w-full rounded-control border border-line-strong bg-surface pl-10 pr-3 text-[16px] text-ink placeholder:text-subtle focus:border-brand focus:outline-none"
          />
        </div>
      </div>
      {residents.isLoading ? (
        <LoadingRows label="Loading residents…" rows={4} />
      ) : rows.length === 0 ? (
        <EmptyState>{q ? 'Nobody matches.' : 'Nobody is staying yet.'}</EmptyState>
      ) : (
        <ul aria-label="Residents" className="-mx-2 flex flex-col pb-2">
          {rows.map((r) => {
            const outstanding = owed.get(r.id)?.outstanding_paise ?? r.outstanding_paise
            return (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => onPick({ residentId: r.id, name: r.full_name, outstandingPaise: outstanding })}
                  className="w-full rounded-xl px-2 text-left hover:bg-surface-2 active:bg-surface-2"
                >
                  <ListRow
                    leading={<Avatar name={r.full_name} />}
                    title={r.full_name}
                    meta={[r.bed_label, r.property_name].filter(Boolean).join(' · ')}
                    trailing={
                      outstanding > 0 ? (
                        <Badge tone="danger">
                          <Money paise={outstanding} /> due
                        </Badge>
                      ) : (
                        <span className="text-[12.5px] text-muted">Paid up</span>
                      )
                    }
                  />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Sheet>
  )
}
