import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { QrImage } from '@/components/QrImage'
import { useDuesQuery, type DueRow } from '@/features/dues/api'
import { joinUrl } from '@/features/poster/qrUrl'
import { useResidentsList } from '@/features/residents/api'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'
import { AllClear } from '../parts/AllClear'
import { BuildingPicker, type BuildingOption } from '../parts/BuildingPicker'
import { Pic } from '../pics/Pic'
import { PRACTICE_DUES } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { useSimpleBoards } from '../useSimpleBoards'
import { getPhraseText } from '../voice/phrases'
import { speak } from '../voice/speak'

interface PersonRow {
  residentId: string
  name: string
  room: string
  bed: string
  leaving: boolean
  owesPaise: number
}

const byRoom = new Intl.Collator('en', { numeric: true })

/**
 * Everyone living in a building, by room and bed: who owes rent (red amount) and who is leaving (orange). Tap a
 * person to open their card. "New tenant" shows the building's join QR for the person to fill in on their phone.
 */
export function People() {
  const navigate = useNavigate()
  const { membership } = useAuth()
  const base = membership?.role === 'owner' ? '/owner' : '/caretaker'
  const { isPractice, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const { properties, boards, isLoading } = useSimpleBoards()
  const duesQuery = useDuesQuery(null)
  const [building, setBuilding] = useState<BuildingOption | null>(null)
  const [showJoin, setShowJoin] = useState(false)
  // Moved out: people who have left, newest first (their card has the deposit to return, if any).
  const [past, setPast] = useState(false)
  const pastQuery = useResidentsList('moved_out', '', past && !isPractice)

  if (isLoading) {
    return (
      <div
        data-testid="people-loading"
        className="flex flex-1 items-center justify-center"
      >
        <Pic id="tenants" size="xl" />
      </div>
    )
  }

  if (properties.length > 1 && !building) {
    return (
      <BuildingPicker
        buildings={properties.map((p) => ({ id: p.id, name: p.name }))}
        onSelect={setBuilding}
      />
    )
  }

  const board = building
    ? boards.find((b) => b.property.id === building.id)
    : boards[0]
  const propertyId = building?.id ?? board?.property.id ?? null
  const qrSlug = properties.find((p) => p.id === propertyId)?.qr_slug ?? null

  if (showJoin && qrSlug) {
    return (
      <div
        data-testid="people-join-qr"
        className="flex flex-1 flex-col items-center justify-center gap-4"
      >
        <QrImage
          text={joinUrl(qrSlug)}
          alt="Join QR"
          testId="people-join-qr-image"
          className="w-64 max-w-full"
        />
        <span className="text-center text-xl font-semibold text-ink">
          {getPhraseText('scan-to-join', lang)}
        </span>
        <button
          type="button"
          data-testid="people-join-back"
          onClick={() => setShowJoin(false)}
          className={PAGER_BTN}
        >
          <ActionLabel pic="back" phrase="back" />
        </button>
      </div>
    )
  }

  const dues: DueRow[] = isPractice
    ? PRACTICE_DUES
    : Array.isArray(duesQuery.data)
      ? duesQuery.data
      : []
  const owes = new Map(dues.map((d) => [d.resident_id, d.outstanding_paise]))
  const current: PersonRow[] = (board?.rooms ?? [])
    .flatMap((room) =>
      (room.beds ?? [])
        .filter((b) => b.is_active && b.stay?.resident)
        .map((b) => ({
          residentId: b.stay!.resident.id,
          name: b.stay!.resident.full_name,
          room: room.label,
          bed: b.label,
          leaving: b.status === 'on_notice',
          owesPaise: owes.get(b.stay!.resident.id) ?? 0,
        })),
    )
    .sort(
      (a, b) => byRoom.compare(a.room, b.room) || byRoom.compare(a.bed, b.bed),
    )
  const gone: PersonRow[] = (
    Array.isArray(pastQuery.data) ? pastQuery.data : []
  )
    .filter((r) => r.property_id === propertyId)
    .map((r) => ({
      residentId: r.id,
      name: r.full_name,
      room: r.room_label ?? '',
      bed: r.bed_label ?? '',
      leaving: false,
      owesPaise: r.outstanding_paise ?? 0,
    }))
  const people = past ? gone : current

  return (
    <div data-testid="people" className="flex min-h-0 flex-1 flex-col gap-3">
      {past && (
        <span className="flex shrink-0 items-center justify-center gap-2 text-lg font-semibold text-muted">
          <Pic id="exit" size="sm" />
          {getPhraseText('left-people', lang)}
        </span>
      )}
      {building && properties.length > 1 && (
        <button
          type="button"
          data-testid="people-building"
          onClick={() => setBuilding(null)}
          className="sm-press flex min-h-12 shrink-0 items-center gap-2 self-center rounded-full bg-surface px-4"
        >
          <Pic id="building" size="sm" variant="bare" />
          <span className="max-w-[14rem] truncate text-lg font-semibold text-ink">
            {building.name}
          </span>
        </button>
      )}

      <div className="-mx-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-1 py-1">
        {people.length === 0 && !(past && pastQuery.isLoading) && (
          <AllClear topic={past ? 'exit' : 'tenants'} testId="people-none" />
        )}
        {people.map((p) => (
          <button
            key={p.residentId}
            type="button"
            data-testid={`person-${p.residentId}`}
            onClick={() => navigate(`${base}/s/tenant/${p.residentId}`)}
            className="sm-press flex min-h-16 shrink-0 items-center gap-3 rounded-card bg-surface px-3 py-2 text-left"
          >
            <span className="sm-tabular flex min-w-14 shrink-0 justify-center rounded-lg bg-[var(--surface-3)] px-1.5 py-1 text-base font-bold text-ink">
              {p.room ? `${p.room}-${p.bed}` : '–'}
            </span>
            <span className="min-w-0 flex-1 truncate text-lg font-semibold text-ink">
              {p.name}
            </span>
            {p.leaving && <Pic id="bed-leaving" size="sm" />}
            {p.owesPaise > 0 && (
              <span
                data-testid={`person-owes-${p.residentId}`}
                className="sm-tabular shrink-0 text-base font-bold text-[var(--sm-money-due)]"
              >
                {formatINR(p.owesPaise)}
              </span>
            )}
            <ChevronRight
              className="size-5 shrink-0 text-muted"
              aria-hidden="true"
            />
          </button>
        ))}
      </div>

      {past ? (
        <button
          type="button"
          data-testid="people-current"
          onClick={() => setPast(false)}
          className={cn(PAGER_BTN, 'shrink-0 self-start')}
        >
          <ActionLabel pic="back" phrase="back" />
        </button>
      ) : (
        <button
          type="button"
          data-testid="people-moved-out"
          onClick={() => {
            void speak('left-people')
            setPast(true)
          }}
          className={cn(PAGER_BTN, 'shrink-0 self-end')}
        >
          <ActionLabel pic="exit" phrase="left-people" />
        </button>
      )}
      {!past && qrSlug && (
        <button
          type="button"
          data-testid="people-add"
          onClick={() => {
            void speak('scan-to-join')
            setShowJoin(true)
          }}
          className={cn(ACTION_BTN, 'w-full shrink-0 bg-surface')}
        >
          <ActionLabel pic="add" phrase="add-tenant" />
        </button>
      )}
    </div>
  )
}
