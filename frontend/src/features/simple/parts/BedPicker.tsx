import { useEffect, useState } from 'react'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { speak } from '../voice/speak'
import { ActionLabel } from './ActionLabel'
import { AllClear } from './AllClear'
import { PAGER_BTN } from './actionButton'

export interface BedOption {
  id: string
  label: string
  status: 'vacant' | 'occupied' | 'on_notice' | 'reserved'
  hasDue?: boolean
}

const STATUS_PIC: Record<BedOption['status'], PicId> = {
  vacant: 'bed-empty',
  occupied: 'bed-occupied',
  on_notice: 'bed-leaving',
  reserved: 'bed-booked',
}

const PAGE_SIZE = 6

export function BedPicker({
  beds,
  onSelect,
}: {
  beds: BedOption[]
  onSelect: (bed: BedOption) => void
}) {
  const [page, setPage] = useState(0)

  useEffect(() => {
    if (beds.length > 0) void speak('pick-bed')
  }, [beds.length])

  if (beds.length === 0) {
    return <AllClear topic="bed-empty" testId="bed-picker-empty" />
  }

  const totalPages = Math.max(1, Math.ceil(beds.length / PAGE_SIZE))
  const safePage = page >= totalPages ? 0 : page
  const slice = beds.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)

  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      <div className="my-auto grid grid-cols-2 gap-3">
        {slice.map((bed) => (
          <button
            key={bed.id}
            type="button"
            data-testid={`pick-bed-${bed.id}`}
            onClick={() => onSelect(bed)}
            className="relative flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-card bg-surface p-3 sm-press"
          >
            {bed.hasDue && (
              <span
                aria-label="Money due"
                className="absolute right-3 top-3 size-4 rounded-full ring-2 ring-white bg-[var(--sm-money-due)]"
              />
            )}
            <Pic id={STATUS_PIC[bed.status]} size="lg" />
            <span className="sm-room-number">{bed.label}</span>
          </button>
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-3">
          {safePage > 0 ? (
            <button
              type="button"
              data-testid="picker-prev"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className={PAGER_BTN}
            >
              <ActionLabel pic="back" phrase="back" />
            </button>
          ) : (
            <div />
          )}
          <button
            type="button"
            data-testid="picker-more"
            onClick={() => setPage((p) => (p + 1) % totalPages)}
            className={PAGER_BTN}
          >
            <ActionLabel pic="more" phrase="more" />
          </button>
        </div>
      )}
    </div>
  )
}
