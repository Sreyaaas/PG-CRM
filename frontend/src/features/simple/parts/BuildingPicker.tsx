import { useEffect, useRef, useState } from 'react'
import { Pic } from '../pics/Pic'
import { speak } from '../voice/speak'
import { ActionLabel } from './ActionLabel'
import { AllClear } from './AllClear'
import { PAGER_BTN } from './actionButton'

export interface BuildingOption {
  id: string
  name: string
}

const PAGE_SIZE = 6

export function BuildingPicker({
  buildings,
  onSelect,
}: {
  buildings: BuildingOption[]
  onSelect: (b: BuildingOption) => void
}) {
  const [page, setPage] = useState(0)
  // Ask "which building?" once when the picker opens, not again each time the list refreshes.
  const asked = useRef(false)

  useEffect(() => {
    if (buildings.length === 1) {
      onSelect(buildings[0])
    } else if (buildings.length > 1 && !asked.current) {
      asked.current = true
      void speak('pick-building')
    }
  }, [buildings, onSelect])

  if (buildings.length === 0) {
    return <AllClear topic="building" testId="building-picker-empty" />
  }

  if (buildings.length <= 1) return null

  const totalPages = Math.max(1, Math.ceil(buildings.length / PAGE_SIZE))
  const start = page * PAGE_SIZE
  const slice = buildings.slice(start, start + PAGE_SIZE)

  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      <div className="my-auto grid grid-cols-2 gap-3">
        {slice.map((b, i) => (
          <button
            key={b.id}
            type="button"
            data-testid={`pick-building-${b.id}`}
            onClick={() => onSelect(b)}
            className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-card bg-surface p-3 sm-press"
          >
            <Pic id="building" size="lg" />
            <span className="sm-tabular text-lg font-semibold text-ink">
              {start + i + 1} · {b.name}
            </span>
          </button>
        ))}
      </div>
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-3">
          {page > 0 ? (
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
