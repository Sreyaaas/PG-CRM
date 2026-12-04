import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  usePropertyQuery,
  type UpiPayeeDetails,
} from '@/features/properties/api'
import { startScan } from '@/features/properties/qrScan'
import { getErrorMessage } from '@/features/residents/api'
import { useBedBoardQuery, type BoardRoom } from '@/features/rooms/api'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'
import { BigAmount } from '../parts/BigAmount'
import { NumberPad } from '../parts/NumberPad'
import { Pic } from '../pics/Pic'
import { PRACTICE_PROPERTIES } from '../practice/practiceData'
import {
  useCreateRoom,
  useSetRoomRent,
  useUpdateBuilding,
  useUpiFromQr,
} from '../setupApi'
import { useSimpleMode } from '../simpleMode'
import { useSimpleBoards } from '../useSimpleBoards'
import { getPhraseText, type Lang } from '../voice/phrases'
import { speak } from '../voice/speak'
import { SetupDetails } from './SetupDetails'
import { SetupRoom } from './SetupRoom'
import { SetupRules, type LateFeeMode } from './SetupRules'

type View =
  | 'main'
  | 'add-number'
  | 'add-beds'
  | 'add-rent'
  | 'rent'
  | 'scan'
  | 'rules'
  | 'room'
  | 'details'

const BED_COUNTS = [1, 2, 3, 4, 5, 6] as const

/** The rent a room shows: its active beds' floor rent (they are usually the same). */
function roomRent(room: BoardRoom): number {
  return room.beds.find((b) => b.is_active)?.base_rent_paise ?? 0
}

/**
 * One building's setup. Rooms show their beds and rent; a new room is its number, how many beds and the rent per bed,
 * all on a number pad. The UPI QR is scanned with the camera. Who lets new tenants in is one switch.
 */
export function SetupBuilding() {
  const { propertyId = '' } = useParams()
  const navigate = useNavigate()
  const { isPractice, prefs, turnOff } = useSimpleMode()
  const lang = prefs.lang ?? 'en'

  const propertyQuery = usePropertyQuery(isPractice ? undefined : propertyId)
  const roomsQuery = useBedBoardQuery(isPractice ? undefined : propertyId)
  const { boards } = useSimpleBoards()
  const createRoom = useCreateRoom(propertyId)
  const setRent = useSetRoomRent(propertyId)
  const update = useUpdateBuilding(propertyId)
  const upiFromQr = useUpiFromQr(propertyId)

  const [practiceNeedsOwner, setPracticeNeedsOwner] = useState(false)
  const [view, setView] = useState<View>('main')
  const [roomLabel, setRoomLabel] = useState('')
  const [beds, setBeds] = useState(2)
  const [rupees, setRupees] = useState('')
  const [rentRoom, setRentRoom] = useState<BoardRoom | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [scanned, setScanned] = useState<UpiPayeeDetails | null>(null)

  const property = isPractice
    ? {
        ...PRACTICE_PROPERTIES[0],
        upi_vpa: null as string | null,
        upi_payee_name: null as string | null,
        checkin_needs_owner: practiceNeedsOwner,
        rent_due_day: 5,
        notice_deadline_day: 5,
        late_fee_mode: 'off' as LateFeeMode,
        late_fee_paise: 0,
        late_fee_cap_paise: null as number | null,
        security_deposit_paise: 1700000,
        maintenance_charge_paise: 0,
        exit_deduction_paise: 150000,
        locality: 'Practice Nagar' as string | null,
        address: null as string | null,
        short_term_daily_rate_paise: null as number | null,
        fallback_upi_id: null as string | null,
        bank_details: null as string | null,
        house_rules: null as string | null,
        is_active: true,
      }
    : propertyQuery.data
  const rooms: BoardRoom[] = isPractice
    ? (boards[0]?.rooms ?? [])
    : (roomsQuery.data ?? [])
  const paise = Number(rupees || '0') * 100

  const back = () => {
    setError(null)
    setView('main')
  }

  const saveRoom = async () => {
    setError(null)
    try {
      if (!isPractice)
        await createRoom.mutateAsync({
          label: roomLabel,
          sharing: beds,
          rentPaise: paise,
        })
      setRoomLabel('')
      setRupees('')
      back()
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save'))
    }
  }

  const saveRent = async () => {
    if (!rentRoom) return
    setError(null)
    try {
      if (!isPractice)
        await setRent.mutateAsync({ roomId: rentRoom.id, rentPaise: paise })
      setRupees('')
      back()
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save'))
    }
  }

  const setNeedsOwner = (needsOwner: boolean) => {
    if (isPractice) setPracticeNeedsOwner(needsOwner)
    else
      update.mutate(
        { checkin_needs_owner: needsOwner },
        { onError: (err) => setError(getErrorMessage(err, 'Could not save')) },
      )
  }

  if (!property) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="building" size="xl" />
      </div>
    )
  }

  const errorLine = error && (
    <p
      data-testid="setup-error"
      className="text-center text-base font-bold text-[var(--sm-cancel)]"
    >
      {error}
    </p>
  )
  const backBtn = (
    <button
      type="button"
      data-testid="setup-back"
      onClick={back}
      className={cn(PAGER_BTN, 'self-start')}
    >
      <ActionLabel pic="back" phrase="back" />
    </button>
  )
  const nextBtn = (
    testId: string,
    disabled: boolean,
    onClick: () => void,
    phrase: 'next' | 'save' = 'next',
  ) => (
    <button
      type="button"
      data-testid={testId}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        ACTION_BTN,
        'w-full max-w-xs !border-transparent bg-[var(--sm-ok)]',
      )}
    >
      <ActionLabel pic="ok" phrase={phrase} tone="white" />
    </button>
  )

  // One room: its number, floor, AC and beds; it reads the room fresh from the list, so a change shows at once.
  const openRoom = rooms.find((x) => x.id === rentRoom?.id) ?? rentRoom
  if (view === 'room' && openRoom) {
    return (
      <SetupRoom
        key={openRoom.id}
        room={openRoom}
        onAllRent={() => {
          setRentRoom(openRoom)
          setRupees(String(roomRent(openRoom) / 100))
          setView('rent')
        }}
        onBack={back}
      />
    )
  }

  if (view === 'details') {
    return (
      <SetupDetails
        propertyId={propertyId}
        details={{
          name: property.name,
          locality: property.locality ?? null,
          address: property.address ?? null,
          short_term_daily_rate_paise:
            property.short_term_daily_rate_paise ?? null,
          fallback_upi_id: property.fallback_upi_id ?? null,
          bank_details: property.bank_details ?? null,
          house_rules: property.house_rules ?? null,
          is_active: property.is_active,
        }}
        onBack={back}
      />
    )
  }

  if (view === 'rules') {
    return (
      <SetupRules
        propertyId={propertyId}
        rules={{
          rent_due_day: property.rent_due_day,
          notice_deadline_day: property.notice_deadline_day,
          late_fee_mode: property.late_fee_mode as LateFeeMode,
          late_fee_paise: property.late_fee_paise,
          late_fee_cap_paise: property.late_fee_cap_paise ?? null,
          security_deposit_paise: property.security_deposit_paise,
          maintenance_charge_paise: property.maintenance_charge_paise,
          exit_deduction_paise: property.exit_deduction_paise,
        }}
        onBack={back}
      />
    )
  }

  if (view === 'scan') {
    return (
      <UpiScan
        lang={lang}
        scanned={scanned}
        busy={upiFromQr.isPending}
        error={error}
        onText={(text) => {
          setError(null)
          if (isPractice) {
            setScanned({
              upi_vpa: 'practicepg@ybl',
              upi_payee_name: 'Practice PG',
              upi_mcc: null,
              warning: null,
            })
            return
          }
          upiFromQr.mutate(text, {
            onSuccess: setScanned,
            onError: (err) =>
              setError(getErrorMessage(err, 'Could not read this QR')),
          })
        }}
        onAgain={() => setScanned(null)}
        onDone={() => {
          setScanned(null)
          back()
        }}
      />
    )
  }

  if (view === 'add-number') {
    return (
      <div
        data-testid="setup-room-number"
        className="flex flex-1 flex-col items-center justify-between gap-2"
      >
        <span className="text-lg font-semibold text-muted">
          {getPhraseText('room-number', lang)}
        </span>
        <span
          data-testid="setup-room-label"
          className="sm-room-number min-w-24 text-center"
        >
          {roomLabel || '…'}
        </span>
        <NumberPad
          value={roomLabel}
          onChange={setRoomLabel}
          maxLength={4}
          testIdPrefix="room-pad"
        />
        {nextBtn('setup-room-next', roomLabel.length === 0, () =>
          setView('add-beds'),
        )}
        {backBtn}
      </div>
    )
  }

  if (view === 'add-beds') {
    return (
      <div
        data-testid="setup-room-beds"
        className="flex flex-1 flex-col items-center justify-center gap-4"
      >
        <span className="sm-room-number">{roomLabel}</span>
        <span className="text-lg font-semibold text-muted">
          {getPhraseText('beds-in-room', lang)}
        </span>
        <div className="grid w-full max-w-xs grid-cols-3 gap-3" role="group">
          {BED_COUNTS.map((n) => (
            <button
              key={n}
              type="button"
              data-testid={`setup-beds-${n}`}
              aria-pressed={beds === n}
              onClick={() => setBeds(n)}
              className={cn(
                'sm-press flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-card border-2 bg-surface',
                beds === n ? 'border-[var(--sm-ok)]' : 'border-transparent',
              )}
            >
              <Pic
                id="bed-empty"
                size="sm"
                variant="bare"
                className="!size-6"
              />
              <span className="sm-tabular text-2xl font-bold text-ink">
                {n}
              </span>
            </button>
          ))}
        </div>
        {nextBtn('setup-beds-next', false, () => setView('add-rent'))}
        <button
          type="button"
          onClick={() => setView('add-number')}
          className={cn(PAGER_BTN, 'self-start')}
        >
          <ActionLabel pic="back" phrase="back" />
        </button>
      </div>
    )
  }

  if (view === 'add-rent' || view === 'rent') {
    const forNew = view === 'add-rent'
    return (
      <div
        data-testid="setup-rent"
        className="flex flex-1 flex-col items-center justify-between gap-2"
      >
        <span className="flex items-center gap-2">
          <span className="sm-room-number">
            {forNew ? roomLabel : rentRoom?.label}
          </span>
          <Pic id="bed-empty" size="sm" variant="bare" className="!size-6" />
          <span className="text-lg font-semibold text-muted">
            {getPhraseText('rent', lang)}
          </span>
        </span>
        <BigAmount paise={paise} />
        <NumberPad
          value={rupees}
          onChange={setRupees}
          maxLength={6}
          testIdPrefix="rent-pad"
        />
        {errorLine}
        {nextBtn(
          'setup-rent-save',
          paise <= 0 || createRoom.isPending || setRent.isPending,
          () => void (forNew ? saveRoom() : saveRent()),
          'save',
        )}
        {forNew ? (
          <button
            type="button"
            onClick={() => setView('add-beds')}
            className={cn(PAGER_BTN, 'self-start')}
          >
            <ActionLabel pic="back" phrase="back" />
          </button>
        ) : (
          backBtn
        )}
      </div>
    )
  }

  const needsOwner = property.checkin_needs_owner
  return (
    <div
      data-testid="setup-building"
      className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-1"
    >
      <button
        type="button"
        data-testid="setup-details-btn"
        onClick={() => {
          setError(null)
          setView('details')
        }}
        className="sm-press flex min-h-14 shrink-0 items-center justify-center gap-2 rounded-card px-3 py-1"
      >
        <span className="text-xl font-semibold text-ink">{property.name}</span>
        {!property.is_active && (
          <Pic
            id="close-building"
            size="sm"
            variant="bare"
            className="!size-5"
          />
        )}
        <Pic
          id="setup"
          size="sm"
          variant="bare"
          className="!size-5 !text-muted"
        />
      </button>

      <div className="grid shrink-0 grid-cols-2 gap-3">
        {rooms.map((r) => (
          <button
            key={r.id}
            type="button"
            data-testid={`setup-room-${r.label}`}
            onClick={() => {
              setRentRoom(r)
              setError(null)
              setView('room')
            }}
            className="sm-press flex min-h-24 flex-col items-center justify-center gap-1 rounded-card bg-surface p-2"
          >
            <span className="sm-room-number">{r.label}</span>
            <span className="flex items-center gap-1 text-base font-semibold text-muted">
              <Pic
                id="bed-empty"
                size="sm"
                variant="bare"
                className="!size-5"
              />
              <span className="sm-tabular">
                {r.beds.filter((b) => b.is_active).length}
              </span>
              <span className="sm-tabular ml-1 text-ink">
                {formatINR(roomRent(r))}
              </span>
            </span>
          </button>
        ))}
      </div>
      <button
        type="button"
        data-testid="setup-add-room"
        onClick={() => {
          void speak('add-room')
          setRoomLabel('')
          setRupees(rooms[0] ? String(roomRent(rooms[0]) / 100) : '')
          setView('add-number')
        }}
        className={cn(ACTION_BTN, 'w-full shrink-0 bg-surface')}
      >
        <ActionLabel pic="add" phrase="add-room" />
      </button>

      <button
        type="button"
        data-testid="setup-upi"
        onClick={() => {
          void speak('scan-upi')
          setView('scan')
        }}
        className="sm-press flex min-h-16 shrink-0 items-center gap-3 rounded-card bg-surface px-4 py-2 text-left"
      >
        <Pic id="upi-qr" size="sm" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-semibold text-muted">
            {getPhraseText('scan-upi', lang)}
          </span>
          <span
            data-testid="setup-upi-id"
            className="truncate text-base font-bold text-ink"
          >
            {property.upi_vpa ?? getPhraseText('not-set', lang)}
          </span>
        </span>
        <Pic id="scan" size="sm" variant="bare" className="!size-6" />
      </button>

      <button
        type="button"
        data-testid="setup-rules-btn"
        onClick={() => {
          void speak('rules')
          setView('rules')
        }}
        className={cn(ACTION_BTN, 'w-full shrink-0 bg-surface')}
      >
        <ActionLabel pic="rules" phrase="rules" />
      </button>

      <div className="flex shrink-0 flex-col gap-2">
        <span className="text-base font-semibold text-muted">
          {getPhraseText('who-lets-in', lang)}
        </span>
        <div className="grid grid-cols-2 gap-3" role="group">
          {(
            [
              {
                owner: true,
                pic: 'owner',
                phrase: 'only-me',
                testId: 'setup-only-me',
              },
              {
                owner: false,
                pic: 'caretaker',
                phrase: 'caretaker-too',
                testId: 'setup-caretaker-too',
              },
            ] as const
          ).map((o) => (
            <button
              key={o.testId}
              type="button"
              data-testid={o.testId}
              aria-pressed={needsOwner === o.owner}
              disabled={update.isPending}
              onClick={() => setNeedsOwner(o.owner)}
              className={cn(
                'sm-press flex min-h-20 flex-col items-center justify-center gap-1 rounded-card border-2 bg-surface p-2',
                needsOwner === o.owner
                  ? 'border-[var(--sm-ok)]'
                  : 'border-transparent',
              )}
            >
              <Pic id={o.pic} size="sm" />
              <span className="text-center text-sm font-bold leading-tight text-ink">
                {getPhraseText(o.phrase, lang)}
              </span>
            </button>
          ))}
        </div>
      </div>
      {errorLine}

      {!isPractice && (
        <button
          type="button"
          data-testid="setup-building-full-page"
          onClick={() => {
            turnOff()
            navigate(`/owner/properties/${propertyId}`)
          }}
          className={cn(PAGER_BTN, 'mt-auto shrink-0 self-end')}
        >
          <ActionLabel pic="more" phrase="more" />
        </button>
      )}
    </div>
  )
}

/** The camera, then the name and UPI ID read from the QR for the owner to say yes or scan again. */
function UpiScan({
  lang,
  scanned,
  busy,
  error,
  onText,
  onAgain,
  onDone,
}: {
  lang: Lang
  scanned: UpiPayeeDetails | null
  busy: boolean
  error: string | null
  onText: (text: string) => void
  onAgain: () => void
  onDone: () => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [cameraFailed, setCameraFailed] = useState(false)
  const onTextRef = useRef(onText)
  useEffect(() => {
    onTextRef.current = onText
  })

  useEffect(() => {
    if (scanned || busy) return
    let stop: (() => void) | null = null
    let cancelled = false
    const video = videoRef.current
    if (!video || !navigator.mediaDevices?.getUserMedia) {
      setCameraFailed(true)
      return
    }
    startScan(video, (text) => {
      stop?.()
      stop = null
      onTextRef.current(text)
    })
      .then((s) => {
        if (cancelled) s()
        else stop = s
      })
      .catch(() => setCameraFailed(true))
    return () => {
      cancelled = true
      stop?.()
    }
  }, [scanned, busy])

  if (scanned) {
    return (
      <div
        data-testid="setup-upi-confirm"
        className="flex flex-1 flex-col items-center justify-center gap-4"
      >
        <Pic id="upi-qr" size="xl" />
        <span className="text-center text-2xl font-bold text-ink">
          {scanned.upi_payee_name ?? '—'}
        </span>
        <span
          data-testid="setup-upi-scanned"
          className="break-all text-center text-xl font-semibold text-muted"
        >
          {scanned.upi_vpa}
        </span>
        {scanned.warning && (
          <p className="text-center text-base font-semibold text-[var(--sm-bed-leaving)]">
            {scanned.warning}
          </p>
        )}
        <span className="text-lg font-semibold text-ink">
          {getPhraseText('is-this-right', lang)}
        </span>
        <div className="grid w-full max-w-xs grid-cols-2 gap-3">
          <button
            type="button"
            data-testid="setup-upi-again"
            onClick={onAgain}
            className={cn(
              ACTION_BTN,
              'px-3 !border-transparent bg-[var(--sm-cancel)]',
            )}
          >
            <ActionLabel pic="scan" phrase="scan" tone="white" />
          </button>
          <button
            type="button"
            data-testid="setup-upi-yes"
            onClick={onDone}
            className={cn(
              ACTION_BTN,
              'px-3 !border-transparent bg-[var(--sm-ok)]',
            )}
          >
            <ActionLabel pic="ok" phrase="yes" tone="white" />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      data-testid="setup-upi-scan"
      className="flex flex-1 flex-col items-center justify-center gap-4"
    >
      <span className="text-center text-lg font-semibold text-ink">
        {getPhraseText('scan-upi', lang)}
      </span>
      {cameraFailed ? (
        <Pic id="cancel" size="xl" />
      ) : (
        <video
          ref={videoRef}
          muted
          playsInline
          className="aspect-square w-full max-w-xs rounded-card bg-black object-cover"
        />
      )}
      {error && (
        <p className="text-center text-base font-bold text-[var(--sm-cancel)]">
          {error}
        </p>
      )}
      <button
        type="button"
        data-testid="setup-back"
        onClick={onDone}
        className={cn(PAGER_BTN, 'self-start')}
      >
        <ActionLabel pic="back" phrase="back" />
      </button>
    </div>
  )
}
