import { useState } from 'react'
import { BuildingPicker, type BuildingOption } from '../parts/BuildingPicker'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { useSimpleBoards } from '../useSimpleBoards'
import { speak } from '../voice/speak'

const STATUS_PIC: Record<string, PicId> = {
  vacant: 'bed-empty',
  occupied: 'bed-occupied',
  on_notice: 'bed-leaving',
  reserved: 'bed-booked',
}

const STATUS_STYLE: Record<string, { border: string; bg: string; color: string }> = {
  vacant: { border: 'var(--sm-bed-empty)', bg: 'var(--sm-bed-empty-bg)', color: 'var(--sm-bed-empty)' },
  occupied: { border: 'var(--sm-bed-occupied)', bg: 'var(--sm-bed-occupied-bg)', color: 'var(--sm-bed-occupied)' },
  on_notice: { border: 'var(--sm-bed-leaving)', bg: 'var(--sm-bed-leaving-bg)', color: 'var(--sm-bed-leaving)' },
  reserved: { border: 'var(--sm-bed-booked)', bg: 'var(--sm-bed-booked-bg)', color: 'var(--sm-bed-booked)' },
}

const PAGE_SIZE = 6

export function EmptyBeds() {
  const { properties, boards, isLoading } = useSimpleBoards()
  const [selectedBuilding, setSelectedBuilding] = useState<BuildingOption | null>(null)
  const [selectedRoomLabel, setSelectedRoomLabel] = useState<string | null>(null)
  const [page, setPage] = useState(0)

  const activeBoard = selectedBuilding
    ? boards.find((b) => b.property.id === selectedBuilding.id)
    : boards.length === 1
      ? boards[0]
      : null

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="bed-empty" size="xl" />
      </div>
    )
  }

  if (properties.length > 1 && !selectedBuilding) {
    return (
      <BuildingPicker
        buildings={properties.map((p) => ({ id: p.id, name: p.name }))}
        onSelect={setSelectedBuilding}
      />
    )
  }

  if (!activeBoard || activeBoard.rooms.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <Pic id="bed-empty" size="xl" />
      </div>
    )
  }

  if (selectedRoomLabel) {
    const room = activeBoard.rooms.find((r) => r.label === selectedRoomLabel)
    const beds = (room?.beds ?? []).filter((b) => b.is_active)
    return (
      <div className="flex flex-1 flex-col justify-between gap-4">
        <div className="flex items-center justify-center gap-3">
          <Pic id="room" size="md" />
          <span className="sm-room-number text-ink">{selectedRoomLabel}</span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {beds.slice(0, 6).map((b) => {
            const pic = STATUS_PIC[b.status] ?? 'bed-empty'
            return (
              <div
                key={b.id}
                data-testid={`empty-bed-detail-${b.id}`}
                className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-line bg-surface p-3 shadow-sm"
              >
                <Pic id={pic} size="lg" />
                <span className="sm-room-number text-ink">{b.label}</span>
              </div>
            )
          })}
        </div>

        <button
          type="button"
          data-testid="room-detail-back"
          onClick={() => setSelectedRoomLabel(null)}
          className="flex min-h-16 items-center justify-center rounded-2xl border-2 border-line bg-surface px-6"
        >
          <Pic id="back" size="md" />
        </button>
      </div>
    )
  }

  const rooms = activeBoard.rooms
  const totalPages = Math.max(1, Math.ceil(rooms.length / PAGE_SIZE))
  const slice = rooms.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)

  return (
    <div data-testid="simple-empty-beds" className="flex flex-1 flex-col justify-between gap-4">
      <div className="grid grid-cols-2 gap-3">
        {slice.map((room) => {
          const activeBeds = (room.beds ?? []).filter((b) => b.is_active)
          const hasVacant = activeBeds.some((b) => b.status === 'vacant')
          const hasLeaving = activeBeds.some((b) => b.status === 'on_notice')
          const hasBooked = activeBeds.some((b) => b.status === 'reserved')
          const dominant = hasVacant ? 'vacant' : hasLeaving ? 'on_notice' : hasBooked ? 'reserved' : 'occupied'
          const style = STATUS_STYLE[dominant]

          return (
            <button
              key={room.id}
              type="button"
              data-testid={`room-square-${room.label}`}
              onClick={() => {
                void speak(STATUS_PIC[dominant])
                setSelectedRoomLabel(room.label)
              }}
              style={{ borderColor: style.border, backgroundColor: style.bg, color: style.color }}
              className="flex min-h-[120px] flex-col items-center justify-center gap-1 rounded-2xl border-4 p-3 shadow-sm active:scale-95"
            >
              <Pic id={STATUS_PIC[dominant]} size="md" />
              <span className="sm-room-number">{room.label}</span>
            </button>
          )
        })}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-end">
          <button
            type="button"
            data-testid="empty-beds-more"
            onClick={() => setPage((p) => (p + 1) % totalPages)}
            className="flex min-h-16 min-w-20 items-center justify-center rounded-2xl border-2 border-line bg-surface px-5"
          >
            <Pic id="more" size="md" />
          </button>
        </div>
      )}
    </div>
  )
}
