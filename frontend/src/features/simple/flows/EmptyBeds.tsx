import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import { formatINR } from '@/lib/money'
import { BuildingPicker, type BuildingOption } from '../parts/BuildingPicker'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { useSimpleBoards } from '../useSimpleBoards'
import { speak } from '../voice/speak'
import { ActionLabel } from '../parts/ActionLabel'
import { PAGER_BTN } from '../parts/actionButton'

const STATUS_PIC: Record<string, PicId> = {
  vacant: 'bed-empty',
  occupied: 'bed-occupied',
  on_notice: 'bed-leaving',
  reserved: 'bed-booked',
}

const STATUS_DOT: Record<string, string> = {
  vacant: 'var(--sm-ok)',
  occupied: 'var(--sm-neutral)',
  on_notice: 'var(--sm-bed-leaving)',
  reserved: 'var(--sm-bed-booked)',
}

const PAGE_SIZE = 6

/**
 * The bed board: every room as a square with one dot per bed (green empty, grey taken, orange leaving, blue booked).
 * Tap a room to see its beds: an empty bed shows its rent, a taken bed shows who sleeps there, and tapping that
 * person opens their tenant card.
 */
export function EmptyBeds() {
  const navigate = useNavigate()
  const { membership } = useAuth()
  const base = membership?.role === 'owner' ? '/owner' : '/caretaker'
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
        <div className="flex justify-center">
          <span className="sm-room-number">{selectedRoomLabel}</span>
        </div>

        <div className="my-auto grid min-h-0 grid-cols-2 gap-3 overflow-y-auto">
          {beds.map((b) => {
            const pic = STATUS_PIC[b.status] ?? 'bed-empty'
            const tenant = b.stay?.resident ?? null
            const body = (
              <>
                <Pic id={pic} size="lg" />
                <span className="sm-room-number">{b.label}</span>
                {tenant ? (
                  <span className="w-full truncate text-center text-base font-semibold text-ink">
                    {tenant.full_name.split(' ')[0]}
                  </span>
                ) : (
                  <span className="sm-tabular text-base font-semibold text-muted">{formatINR(b.base_rent_paise)}</span>
                )}
              </>
            )
            return tenant ? (
              <button
                key={b.id}
                type="button"
                data-testid={`empty-bed-detail-${b.id}`}
                onClick={() => navigate(`${base}/s/tenant/${tenant.id}`)}
                className="sm-press flex min-h-[132px] flex-col items-center justify-center gap-1.5 sm-card p-3"
              >
                {body}
              </button>
            ) : (
              <div
                key={b.id}
                data-testid={`empty-bed-detail-${b.id}`}
                className="flex min-h-[132px] flex-col items-center justify-center gap-1.5 sm-card p-3"
              >
                {body}
              </div>
            )
          })}
        </div>

        <button
          type="button"
          data-testid="room-detail-back"
          onClick={() => setSelectedRoomLabel(null)}
          className={`${PAGER_BTN} self-center`}
        >
          <ActionLabel pic="back" phrase="back" />
        </button>
      </div>
    )
  }

  const rooms = activeBoard.rooms
  const totalPages = Math.max(1, Math.ceil(rooms.length / PAGE_SIZE))
  const slice = rooms.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)

  return (
    <div data-testid="simple-empty-beds" className="flex flex-1 flex-col justify-between gap-4">
      <div className="my-auto grid grid-cols-2 gap-3">
        {slice.map((room) => {
          const activeBeds = (room.beds ?? []).filter((b) => b.is_active)
          const hasVacant = activeBeds.some((b) => b.status === 'vacant')
          const hasLeaving = activeBeds.some((b) => b.status === 'on_notice')
          const hasBooked = activeBeds.some((b) => b.status === 'reserved')
          const dominant = hasVacant ? 'vacant' : hasLeaving ? 'on_notice' : hasBooked ? 'reserved' : 'occupied'

          return (
            <button
              key={room.id}
              type="button"
              data-testid={`room-square-${room.label}`}
              onClick={() => {
                void speak(STATUS_PIC[dominant])
                setSelectedRoomLabel(room.label)
              }}
              className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-card bg-surface p-3 sm-press"
            >
              <Pic id={STATUS_PIC[dominant]} size="md" />
              <span className="sm-room-number">{room.label}</span>
              <span className="flex flex-wrap justify-center gap-1" aria-hidden="true">
                {activeBeds.map((b) => (
                  <span
                    key={b.id}
                    data-testid={`room-dot-${b.id}`}
                    className="size-2.5 rounded-full"
                    style={{ background: STATUS_DOT[b.status] ?? STATUS_DOT.occupied }}
                  />
                ))}
              </span>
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
            className={PAGER_BTN}
          >
            <ActionLabel pic="more" phrase="more" />
          </button>
        </div>
      )}
    </div>
  )
}
