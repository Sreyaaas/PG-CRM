import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import { QrImage } from '@/components/QrImage'
import { joinUrl } from '@/features/poster/qrUrl'
import { formatINR } from '@/lib/money'
import { BuildingPicker, type BuildingOption } from '../parts/BuildingPicker'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { useSimpleBoards } from '../useSimpleBoards'
import { getPhraseText } from '../voice/phrases'
import { speak } from '../voice/speak'
import { useSimpleMode } from '../simpleMode'
import { ActionLabel } from '../parts/ActionLabel'
import { AllClear } from '../parts/AllClear'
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
  const [selectedFloor, setSelectedFloor] = useState<number | null>(null)
  const [selectedRoomLabel, setSelectedRoomLabel] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [joinBed, setJoinBed] = useState<string | null>(null)
  const { prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'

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
        <AllClear topic="bed-empty" testId="empty-beds-none" />
        <button
          type="button"
          data-testid="empty-beds-home"
          onClick={() => navigate(base)}
          className="flex min-h-16 items-center justify-center rounded-2xl border-2 border-line bg-surface px-6 shadow-sm active:scale-95"
        >
          <Pic id="home" size="md" />
        </button>
      </div>
    )
  }

  // A new tenant scans this with their phone to fill the join form; the owner then approves them.
  const qrSlug = properties.find((p) => p.id === activeBoard.property.id)?.qr_slug ?? null
  if (joinBed && qrSlug) {
    return (
      <div data-testid="join-qr" className="flex flex-1 flex-col items-center justify-center gap-4">
        <span className="sm-room-number">{joinBed}</span>
        <QrImage text={joinUrl(qrSlug)} alt="Join QR" testId="join-qr-image" className="w-64 max-w-full" />
        <span className="text-center text-xl font-semibold text-ink">{getPhraseText('scan-to-join', lang)}</span>
        <button type="button" data-testid="join-qr-back" onClick={() => setJoinBed(null)} className={PAGER_BTN}>
          <ActionLabel pic="back" phrase="back" />
        </button>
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

        {beds.length === 0 ? (
          <AllClear topic="bed-empty" testId="room-beds-empty" />
        ) : (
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
            ) : b.status === 'vacant' && qrSlug ? (
              <button
                key={b.id}
                type="button"
                data-testid={`empty-bed-detail-${b.id}`}
                onClick={() => {
                  void speak('scan-to-join')
                  setJoinBed(`${selectedRoomLabel}-${b.label}`)
                }}
                className="sm-press flex min-h-[132px] flex-col items-center justify-center gap-1.5 sm-card p-3"
              >
                {body}
              </button>
            ) : (
              <button
                key={b.id}
                type="button"
                data-testid={`empty-bed-detail-${b.id}`}
                onClick={() => {
                  void speak(pic)
                  if (b.status === 'vacant' || b.status === 'reserved') {
                    navigate(`${base}/s/waiting`)
                  }
                }}
                className="sm-press flex min-h-[132px] flex-col items-center justify-center gap-1.5 sm-card p-3"
              >
                {body}
              </button>
            )
          })}
        </div>
        )}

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

  const floors = Array.from(new Set(activeBoard.rooms.map((r) => r.floor ?? 0))).sort((a, b) => a - b)
  const activeFloor = selectedFloor !== null && floors.includes(selectedFloor) ? selectedFloor : floors[0]
  const rooms = activeBoard.rooms.filter((r) => (r.floor ?? 0) === activeFloor)
  const totalPages = Math.max(1, Math.ceil(rooms.length / PAGE_SIZE))
  const slice = rooms.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)

  return (
    <div data-testid="simple-empty-beds" className="flex flex-1 flex-col justify-between gap-3">
      {selectedBuilding && properties.length > 1 && (
        <button
          type="button"
          data-testid="rooms-building"
          onClick={() => {
            setPage(0)
            setSelectedBuilding(null)
          }}
          className="sm-press flex min-h-12 items-center gap-2 self-center rounded-full bg-surface px-4"
        >
          <Pic id="building" size="sm" variant="bare" />
          <span className="max-w-[14rem] truncate text-lg font-semibold text-ink">{selectedBuilding.name}</span>
        </button>
      )}
      {floors.length > 0 && (
        <div className="flex shrink-0 items-center gap-2 overflow-x-auto pb-1" data-testid="floor-tabs">
          {floors.map((f) => {
            const isSelected = f === activeFloor
            return (
              <button
                key={f}
                type="button"
                data-testid={`floor-tab-${f}`}
                aria-pressed={isSelected}
                onClick={() => {
                  setSelectedFloor(f)
                  setPage(0)
                }}
                className={`flex min-h-12 min-w-16 shrink-0 items-center justify-center rounded-2xl border-2 px-4 text-base font-extrabold transition active:scale-95 ${
                  isSelected
                    ? 'border-ink bg-ink text-surface shadow-sm'
                    : 'border-line bg-surface text-ink'
                }`}
              >
                {f === 0 ? 'Ground' : `Floor ${f}`}
              </button>
            )
          })}
        </div>
      )}

      <div className="my-auto grid grid-cols-2 gap-3">
        {slice.map((room) => {
          const activeBeds = (room.beds ?? []).filter((b) => b.is_active)
          const hasVacant = activeBeds.some((b) => b.status === 'vacant')
          const hasLeaving = activeBeds.some((b) => b.status === 'on_notice')
          const hasBooked = activeBeds.some((b) => b.status === 'reserved')
          const dominant = hasVacant ? 'vacant' : hasLeaving ? 'on_notice' : hasBooked ? 'reserved' : 'occupied'
          const freeCount = activeBeds.filter((b) => b.status === 'vacant').length
          // Some beds free, some taken: say how many are free out of all, so it doesn't look like an empty room.
          const partFull = freeCount > 0 && freeCount < activeBeds.length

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
              <span className="flex flex-wrap justify-center gap-1.5" aria-hidden="true">
                {activeBeds.map((b) => (
                  <span
                    key={b.id}
                    data-testid={`room-dot-${b.id}`}
                    className="size-3.5 rounded-full"
                    style={{ background: STATUS_DOT[b.status] ?? STATUS_DOT.occupied }}
                  />
                ))}
              </span>
              {partFull && (
                <span
                  data-testid={`room-free-${room.label}`}
                  className="sm-tabular rounded-full px-2.5 py-0.5 text-base font-bold text-white"
                  style={{ background: 'var(--sm-ok)' }}
                  aria-label={`${freeCount} of ${activeBeds.length} beds empty`}
                >
                  {freeCount}/{activeBeds.length}
                </span>
              )}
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
