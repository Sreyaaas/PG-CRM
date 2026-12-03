import { useEffect, useState } from 'react'
import { Pic } from '../pics/Pic'
import { speak } from '../voice/speak'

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

  useEffect(() => {
    if (buildings.length === 1) {
      onSelect(buildings[0])
    } else if (buildings.length > 1) {
      void speak('pick-building')
    }
  }, [buildings, onSelect])

  if (buildings.length <= 1) return null

  const totalPages = Math.max(1, Math.ceil(buildings.length / PAGE_SIZE))
  const start = page * PAGE_SIZE
  const slice = buildings.slice(start, start + PAGE_SIZE)

  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      <div className="grid grid-cols-2 gap-3">
        {slice.map((b, i) => (
          <button
            key={b.id}
            type="button"
            data-testid={`pick-building-${b.id}`}
            onClick={() => onSelect(b)}
            className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-line bg-surface p-3 shadow-sm active:scale-95"
          >
            <Pic id="building" size="lg" />
            <span className="sm-tabular text-xl font-extrabold text-ink">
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
              className="flex min-h-16 min-w-16 items-center justify-center rounded-2xl border-2 border-line bg-surface px-5"
            >
              <Pic id="back" size="md" />
            </button>
          ) : (
            <div />
          )}
          <button
            type="button"
            data-testid="picker-more"
            onClick={() => setPage((p) => (p + 1) % totalPages)}
            className="flex min-h-16 min-w-16 items-center justify-center rounded-2xl border-2 border-line bg-surface px-5"
          >
            <Pic id="more" size="md" />
          </button>
        </div>
      )}
    </div>
  )
}
