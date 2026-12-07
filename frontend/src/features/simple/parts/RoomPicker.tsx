import { useEffect, useState } from 'react'
import { Pic } from '../pics/Pic'
import { speak } from '../voice/speak'
import { AllClear } from './AllClear'
import { ActionLabel } from './ActionLabel'
import { PAGER_BTN } from './actionButton'

export interface RoomOption {
  id: string
  label: string
  hasDue?: boolean
}

const PAGE_SIZE = 6

export function RoomPicker({
  rooms,
  onSelect,
}: {
  rooms: RoomOption[]
  onSelect: (room: RoomOption) => void
}) {
  const [page, setPage] = useState(0)

  useEffect(() => {
    if (rooms.length > 0) void speak('pick-room')
  }, [rooms.length])

  if (rooms.length === 0) {
    return <AllClear topic="room" testId="room-picker-empty" />
  }

  const totalPages = Math.max(1, Math.ceil(rooms.length / PAGE_SIZE))
  const safePage = page >= totalPages ? 0 : page
  const slice = rooms.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)

  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      <div className="my-auto grid grid-cols-2 gap-3">
        {slice.map((room) => (
          <button
            key={room.id}
            type="button"
            data-testid={`pick-room-${room.label}`}
            onClick={() => onSelect(room)}
            className="relative flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-card bg-surface p-3 sm-press"
          >
            {room.hasDue && (
              <span
                aria-label="Money due"
                className="absolute right-3 top-3 size-4 rounded-full ring-2 ring-white bg-[var(--sm-money-due)]"
              />
            )}
            <Pic id="room" size="md" />
            <span className="sm-room-number">{room.label}</span>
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
