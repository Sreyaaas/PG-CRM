import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import {
  useApproveCheckin,
  useBedBoard,
  useCheckinDetail,
  useCreateDiscountRequest,
  useDiscountRequestsList,
  usePendingCheckins,
  useRejectCheckin,
  type OnboardingRequestSummary,
} from '@/features/checkins/useCheckins'
import { getErrorMessage, getTodayIST } from '@/features/residents/api'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'
import { AllClear } from '../parts/AllClear'
import { BedPicker, type BedOption } from '../parts/BedPicker'
import { BigAmount } from '../parts/BigAmount'
import { CancelCountdown } from '../parts/CancelCountdown'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { NumberPad } from '../parts/NumberPad'
import { ResultScreen } from '../parts/ResultScreen'
import { setupInputClass } from '../parts/setupInput'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import {
  PRACTICE_CHECKIN_CHARGES,
  PRACTICE_CHECKINS,
  PRACTICE_VACANT_BEDS,
} from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText } from '../voice/phrases'
import { speak, type PhraseKey } from '../voice/speak'

type Step =
  | 'list'
  | 'person'
  | 'bed'
  | 'charges'
  | 'countdown'
  | 'reject-countdown'
  | 'result'
type StayType = 'monthly' | 'short_term'
type MoneyField = 'rent' | 'deposit' | 'maintenance'
type DateField = 'checkIn' | 'checkout'
type Edit =
  { kind: 'money'; field: MoneyField } | { kind: 'date'; field: DateField }

interface Charges {
  rent_paise: number | null
  deposit_paise: number
  maintenance_charge_paise: number
}

/** Practice beds carry no rent; the practice charges stand for every bed. */
const PRACTICE_FLOOR = PRACTICE_CHECKIN_CHARGES.rent_paise
const PRACTICE_DAILY_RATE = 50000

/**
 * New people waiting to move in. Tap a person to see their photo, then check them in or say no. Checking in: pick an
 * empty bed, and the charges come from the bed and the building. Each line can be changed on the number pad (rent,
 * deposit, joining charge), the day they move in, and a short stay with the day they leave. A caretaker who agrees a
 * rent below the bed's rent asks the owner first; the owner's yes lets them check in at that rent. Where the owner
 * decides on every new tenant ("Only me" building), a caretaker sees that instead of the buttons.
 */
export function PeopleWaiting() {
  const navigate = useNavigate()
  const { membership } = useAuth()
  const { isPractice, turnOff, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const role = membership?.role ?? 'caretaker'
  const isOwner = role === 'owner'
  const base = isOwner ? '/owner' : '/caretaker'

  const checkinsQuery = usePendingCheckins()
  const list: Pick<
    OnboardingRequestSummary,
    'id' | 'full_name' | 'owner_must_approve'
  >[] = isPractice
    ? PRACTICE_CHECKINS
    : Array.isArray(checkinsQuery.data)
      ? checkinsQuery.data
      : []

  const [step, setStep] = useState<Step>('list')
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [bed, setBed] = useState<BedOption | null>(null)
  const [result, setResult] = useState<{ ok: boolean; error?: string | null }>({
    ok: false,
  })
  const [today] = useState(getTodayIST)
  const [stayType, setStayType] = useState<StayType>('monthly')
  const [over, setOver] = useState<Partial<Record<MoneyField, number>>>({})
  const [checkIn, setCheckIn] = useState(today)
  const [checkout, setCheckout] = useState('')
  const [edit, setEdit] = useState<Edit | null>(null)
  const [draft, setDraft] = useState('')
  const [askError, setAskError] = useState<string | null>(null)
  const [practiceAsked, setPracticeAsked] = useState(false)

  const detailQuery = useCheckinDetail(
    isPractice ? undefined : (pickedId ?? undefined),
  )
  const detail = detailQuery.data ?? null
  const chargesQuery = useCheckinDetail(
    isPractice || !bed ? undefined : (pickedId ?? undefined),
    { bedId: bed?.id ?? null, stayType },
  )
  const boardQuery = useBedBoard(isPractice ? undefined : detail?.property_id)
  const approve = useApproveCheckin(pickedId ?? '', detail?.property_id)
  const reject = useRejectCheckin(pickedId ?? '')
  const discountsQuery = useDiscountRequestsList(
    !isPractice && !isOwner && step === 'charges',
  )
  const askDiscount = useCreateDiscountRequest()

  const person = list.find((p) => p.id === pickedId) ?? null
  const ownerOnly = Boolean(person?.owner_must_approve) && !isOwner

  const { vacantBeds, floorOf } = useMemo(() => {
    if (isPractice)
      return {
        vacantBeds: PRACTICE_VACANT_BEDS,
        floorOf: new Map(
          PRACTICE_VACANT_BEDS.map((b) => [b.id, PRACTICE_FLOOR]),
        ),
      }
    const floors = new Map<string, number>()
    const beds = (boardQuery.data?.rooms ?? []).flatMap((room) =>
      room.beds
        .filter((b) => b.status === 'vacant' && b.is_active)
        .map((b) => {
          floors.set(b.id, b.base_rent_paise)
          return {
            id: b.id,
            label: `${room.label}${b.label}`,
            status: 'vacant' as const,
          }
        }),
    )
    return { vacantBeds: beds, floorOf: floors }
  }, [isPractice, boardQuery.data])

  // Practice: a short stay is charged by the day, as the server does with the building's daily rate.
  const suggested: Charges | null = isPractice
    ? stayType === 'short_term'
      ? { ...PRACTICE_CHECKIN_CHARGES, rent_paise: PRACTICE_DAILY_RATE }
      : PRACTICE_CHECKIN_CHARGES
    : chargesQuery.data
      ? chargesQuery.data.suggested
      : null
  const rent = over.rent ?? suggested?.rent_paise ?? null
  const deposit = over.deposit ?? suggested?.deposit_paise ?? 0
  const maintenance =
    over.maintenance ?? suggested?.maintenance_charge_paise ?? 0

  // A caretaker's rent below the bed's rent needs the owner's yes first (the server holds the same rule).
  const floor = bed ? (floorOf.get(bed.id) ?? 0) : 0
  const belowFloor =
    !isOwner && stayType === 'monthly' && rent !== null && rent < floor
  const asked = (Array.isArray(discountsQuery.data) ? discountsQuery.data : [])
    .filter(
      (d) => bed && d.bed_id === bed.id && d.requested_rent_paise === rent,
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
  const approvedDiscount = asked.find((d) => d.status === 'approved') ?? null
  const pendingDiscount =
    asked.find((d) => d.status === 'pending') ??
    (isPractice && practiceAsked ? { id: 'practice' } : null)

  const startCheckIn = () => {
    setBed(null)
    setStayType('monthly')
    setOver({})
    setCheckIn(today)
    setCheckout('')
    setEdit(null)
    setAskError(null)
    setPracticeAsked(false)
  }

  const sendApprove = async () => {
    if (!bed || rent === null) return
    if (isPractice) {
      setResult({ ok: true })
      setStep('result')
      return
    }
    try {
      await approve.mutateAsync({
        bed_id: bed.id,
        stay_type: stayType,
        rent_paise: rent,
        deposit_paise: deposit,
        maintenance_charge_paise: maintenance,
        check_in_date: checkIn,
        expected_vacate_date: stayType === 'short_term' ? checkout : null,
        discount_request_id: belowFloor ? (approvedDiscount?.id ?? null) : null,
      })
      setResult({ ok: true })
    } catch (err) {
      setResult({ ok: false, error: getErrorMessage(err, 'Could not save') })
    }
    setStep('result')
  }

  const sendReject = async () => {
    if (isPractice) {
      setResult({ ok: true })
      setStep('result')
      return
    }
    try {
      await reject.mutateAsync(isOwner ? 'Owner said no' : 'Caretaker said no')
      setResult({ ok: true })
    } catch (err) {
      setResult({ ok: false, error: getErrorMessage(err, 'Could not save') })
    }
    setStep('result')
  }

  const sendAsk = async () => {
    if (!bed || rent === null) return
    setAskError(null)
    if (isPractice) {
      setPracticeAsked(true)
      return
    }
    try {
      await askDiscount.mutateAsync({
        bed_id: bed.id,
        requested_rent_paise: rent,
        reason: 'Asked from Simple Mode',
        onboarding_request_id: pickedId ?? undefined,
      })
      void discountsQuery.refetch()
    } catch (err) {
      setAskError(getErrorMessage(err, 'Could not save'))
    }
  }

  const openFullPage = () => {
    if (isPractice || !pickedId) return
    turnOff()
    navigate(`${base}/check-ins/${pickedId}`)
  }

  if (!isPractice && checkinsQuery.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="person-arriving" size="xl" />
      </div>
    )
  }

  if (step === 'result') {
    return (
      <ResultScreen
        ok={result.ok}
        errorMessage={result.error}
        onHome={() => navigate(base)}
      />
    )
  }

  if (step === 'countdown' || step === 'reject-countdown') {
    const rejecting = step === 'reject-countdown'
    return (
      <CancelCountdown
        seconds={5}
        onSend={() => void (rejecting ? sendReject() : sendApprove())}
        onCancel={() => setStep(rejecting ? 'person' : 'charges')}
      />
    )
  }

  if (step === 'list' || !person) {
    if (list.length === 0)
      return <AllClear topic="person-arriving" testId="simple-waiting-empty" />
    return (
      <div
        data-testid="simple-waiting"
        className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-1"
      >
        {list.map((req) => (
          <button
            key={req.id}
            type="button"
            data-testid={`waiting-person-${req.id}`}
            onClick={() => {
              setPickedId(req.id)
              startCheckIn()
              setStep('person')
            }}
            className="sm-press flex min-h-20 shrink-0 items-center gap-3 rounded-card bg-surface px-4 py-3 text-left"
          >
            <Pic id="person-arriving" size="md" />
            <span className="min-w-0 flex-1 truncate text-lg font-semibold text-ink">
              {req.full_name}
            </span>
            {req.owner_must_approve && <Pic id="owner" size="sm" />}
          </button>
        ))}
      </div>
    )
  }

  const face = (
    <div className="flex flex-col items-center gap-2">
      {detail?.selfie_url ? (
        <img
          src={detail.selfie_url}
          alt=""
          data-testid="waiting-selfie"
          className="size-28 rounded-full object-cover ring-4 ring-[var(--sm-plate)]"
        />
      ) : (
        <Pic id="person-arriving" size="xl" />
      )}
      <span
        data-testid="waiting-name"
        className="text-center text-xl font-semibold text-ink"
      >
        {person.full_name}
      </span>
    </div>
  )

  if (step === 'person') {
    return (
      <div
        data-testid="waiting-person-step"
        className="flex flex-1 flex-col items-center justify-center gap-5"
      >
        {face}
        {ownerOnly ? (
          <span
            data-testid="waiting-owner-approves"
            className="flex items-center gap-3 rounded-card bg-surface px-4 py-3 text-ink"
          >
            <Pic id="owner" size="md" />
            <span className="text-base font-semibold">
              {getPhraseText('owner-approves', lang)}
            </span>
          </span>
        ) : (
          <>
            <button
              type="button"
              data-testid="waiting-check-in"
              disabled={!isPractice && !detail}
              onClick={() => {
                void speak('check-in')
                setStep('bed')
              }}
              className={cn(ACTION_BTN, 'w-full max-w-xs bg-[var(--sm-ok)]')}
            >
              <ActionLabel pic="bed-empty" phrase="check-in" tone="white" />
            </button>
            <HoldToConfirm
              testId="waiting-say-no"
              pic="reject"
              tone="reject"
              label="say-no"
              ariaLabel="Hold: say no"
              disabled={!isPractice && !detail}
              onConfirm={() => setStep('reject-countdown')}
            />
          </>
        )}
        {!isPractice && (
          <button
            type="button"
            data-testid="waiting-full-page"
            onClick={openFullPage}
            className={PAGER_BTN}
          >
            <ActionLabel pic="more" phrase="more" />
          </button>
        )}
      </div>
    )
  }

  if (step === 'bed') {
    if (!isPractice && boardQuery.isLoading) {
      return (
        <div className="flex flex-1 items-center justify-center">
          <Pic id="bed-empty" size="xl" />
        </div>
      )
    }
    if (vacantBeds.length === 0)
      return <AllClear topic="bed-occupied" testId="waiting-no-beds" />
    return (
      <BedPicker
        beds={vacantBeds}
        onSelect={(b) => {
          setBed(b)
          setStep('charges')
        }}
      />
    )
  }

  // Changing one line: an amount on the number pad, or a day on the phone's calendar.
  if (edit) {
    const done = () => setEdit(null)
    const backBtn = (
      <button
        type="button"
        data-testid="waiting-edit-back"
        onClick={done}
        className={cn(PAGER_BTN, 'shrink-0 self-start')}
      >
        <ActionLabel pic="back" phrase="back" />
      </button>
    )
    if (edit.kind === 'money') {
      const paise = Number(draft || '0') * 100
      const phrase: PhraseKey = edit.field
      return (
        <div
          data-testid="waiting-edit-money"
          className="flex flex-1 flex-col items-center justify-between gap-2"
        >
          <span className="text-lg font-semibold text-ink">
            {getPhraseText(phrase, lang)}
            {edit.field === 'rent' && stayType === 'short_term'
              ? ` · ${getPhraseText('per-day', lang)}`
              : ''}
          </span>
          <BigAmount paise={paise} />
          <NumberPad
            value={draft}
            onChange={setDraft}
            maxLength={7}
            testIdPrefix="waiting-pad"
          />
          <button
            type="button"
            data-testid="waiting-edit-save"
            disabled={edit.field === 'rent' && paise <= 0}
            onClick={() => {
              setOver((o) => ({ ...o, [edit.field]: paise }))
              done()
            }}
            className={cn(
              ACTION_BTN,
              'w-full max-w-xs !border-transparent bg-[var(--sm-ok)]',
            )}
          >
            <ActionLabel pic="ok" phrase="ok" tone="white" />
          </button>
          {backBtn}
        </div>
      )
    }
    return (
      <div
        data-testid="waiting-edit-date"
        className="flex flex-1 flex-col items-center justify-center gap-4"
      >
        <Pic id="calendar" size="xl" />
        <span className="text-lg font-semibold text-ink">
          {getPhraseText(
            edit.field === 'checkIn' ? 'moving-in-on' : 'leave-date',
            lang,
          )}
        </span>
        <input
          type="date"
          data-testid="waiting-date-input"
          aria-label={edit.field === 'checkIn' ? 'Moving in on' : 'Leaving on'}
          min={
            edit.field === 'checkout' ? checkIn : isOwner ? undefined : today
          }
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className={setupInputClass}
        />
        <button
          type="button"
          data-testid="waiting-edit-save"
          disabled={!draft}
          onClick={() => {
            if (edit.field === 'checkIn') setCheckIn(draft)
            else setCheckout(draft)
            done()
          }}
          className={cn(
            ACTION_BTN,
            'w-full max-w-xs !border-transparent bg-[var(--sm-ok)]',
          )}
        >
          <ActionLabel pic="ok" phrase="ok" tone="white" />
        </button>
        {backBtn}
      </div>
    )
  }

  const dateText = (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString(`${lang}-IN`, {
      day: 'numeric',
      month: 'short',
    })
  const lines: {
    id: string
    pic: PicId
    phrase: PhraseKey
    value: string
    onClick: () => void
  }[] = [
    {
      id: 'rent',
      pic: 'money-due',
      phrase: 'rent',
      value:
        rent === null
          ? '…'
          : `${formatINR(rent)}${stayType === 'short_term' ? ` · ${getPhraseText('per-day', lang)}` : ''}`,
      onClick: () => {
        setDraft(rent ? String(rent / 100) : '')
        setEdit({ kind: 'money', field: 'rent' })
      },
    },
    {
      id: 'deposit',
      pic: 'cash',
      phrase: 'deposit',
      value: formatINR(deposit),
      onClick: () => {
        setDraft(deposit ? String(deposit / 100) : '')
        setEdit({ kind: 'money', field: 'deposit' })
      },
    },
    {
      id: 'maintenance',
      pic: 'e-maintenance_repairs',
      phrase: 'maintenance',
      value: formatINR(maintenance),
      onClick: () => {
        setDraft(maintenance ? String(maintenance / 100) : '')
        setEdit({ kind: 'money', field: 'maintenance' })
      },
    },
    {
      id: 'check-in-date',
      pic: 'calendar',
      phrase: 'moving-in-on',
      value: dateText(checkIn),
      onClick: () => {
        setDraft(checkIn)
        setEdit({ kind: 'date', field: 'checkIn' })
      },
    },
  ]
  if (stayType === 'short_term')
    lines.push({
      id: 'leave-date',
      pic: 'short-stay',
      phrase: 'leave-date',
      value: checkout ? dateText(checkout) : '…',
      onClick: () => {
        setDraft(checkout || checkIn)
        setEdit({ kind: 'date', field: 'checkout' })
      },
    })
  const ready =
    suggested !== null &&
    rent !== null &&
    (stayType === 'monthly' || checkout !== '')

  return (
    <div
      data-testid="waiting-charges-step"
      className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-1"
    >
      <div className="flex shrink-0 items-center justify-center gap-3">
        <Pic id="person-arriving" size="sm" />
        <span
          data-testid="waiting-name"
          className="min-w-0 truncate text-xl font-semibold text-ink"
        >
          {person.full_name}
        </span>
        {bed && <span className="sm-room-number">{bed.label}</span>}
      </div>

      <div className="grid shrink-0 grid-cols-2 gap-2" role="group">
        {(
          [
            { type: 'monthly', pic: 'calendar', phrase: 'monthly' },
            { type: 'short_term', pic: 'short-stay', phrase: 'short-stay' },
          ] as const
        ).map((o) => (
          <button
            key={o.type}
            type="button"
            data-testid={`waiting-stay-${o.type}`}
            aria-pressed={stayType === o.type}
            onClick={() => {
              setStayType(o.type)
              setOver((v) => ({ ...v, rent: undefined }))
            }}
            className={cn(
              'sm-press flex min-h-14 items-center justify-center gap-2 rounded-card border-2 bg-surface px-2',
              stayType === o.type
                ? 'border-[var(--sm-ok)]'
                : 'border-transparent',
            )}
          >
            <Pic id={o.pic} size="sm" variant="bare" className="!size-6" />
            <span className="text-base font-bold leading-tight text-ink">
              {getPhraseText(o.phrase, lang)}
            </span>
          </button>
        ))}
      </div>

      {lines.map((l) => (
        <button
          key={l.id}
          type="button"
          data-testid={`waiting-${l.id}`}
          onClick={l.onClick}
          className="sm-press flex min-h-14 shrink-0 items-center gap-3 rounded-card bg-surface px-3 py-1.5 text-left"
        >
          <Pic id={l.pic} size="sm" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold text-muted">
              {getPhraseText(l.phrase, lang)}
            </span>
            <span className="sm-tabular line-clamp-2 text-lg font-bold leading-snug text-ink">
              {l.value}
            </span>
          </span>
        </button>
      ))}

      {askError && (
        <p className="text-center text-base font-bold text-[var(--sm-cancel)]">
          {askError}
        </p>
      )}

      <div className="flex shrink-0 justify-center pt-1">
        {!ready ? null : belowFloor && !approvedDiscount ? (
          pendingDiscount ? (
            <span
              data-testid="waiting-discount-pending"
              className="flex items-center gap-3 rounded-card bg-surface px-4 py-3 text-ink"
            >
              <Pic id="owner" size="md" />
              <span className="text-base font-semibold">
                {getPhraseText('waiting-owner', lang)}
              </span>
            </span>
          ) : (
            <button
              type="button"
              data-testid="waiting-ask-discount"
              disabled={askDiscount.isPending}
              onClick={() => void sendAsk()}
              className={cn(ACTION_BTN, 'w-full max-w-xs bg-surface')}
            >
              <ActionLabel pic="owner" phrase="ask-discount" />
            </button>
          )
        ) : (
          <HoldToConfirm
            testId="waiting-confirm"
            onConfirm={() => setStep('countdown')}
          />
        )}
      </div>
    </div>
  )
}
