import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import {
  useApproveCheckin,
  useBedBoard,
  useCheckinDetail,
  usePendingCheckins,
  type OnboardingRequestSummary,
} from '@/features/checkins/useCheckins'
import { getErrorMessage, getTodayIST } from '@/features/residents/api'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'
import { AllClear } from '../parts/AllClear'
import { BedPicker, type BedOption } from '../parts/BedPicker'
import { CancelCountdown } from '../parts/CancelCountdown'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { ResultScreen } from '../parts/ResultScreen'
import { Pic } from '../pics/Pic'
import {
  PRACTICE_CHECKIN_CHARGES,
  PRACTICE_CHECKINS,
  PRACTICE_VACANT_BEDS,
} from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText } from '../voice/phrases'
import { speak, type PhraseKey } from '../voice/speak'

type Step = 'list' | 'person' | 'bed' | 'charges' | 'countdown' | 'result'

interface Charges {
  rent_paise: number | null
  deposit_paise: number
  maintenance_charge_paise: number
}

/**
 * New people waiting to move in. Tap a person to see their photo, pick an empty bed, and the charges come from the
 * bed and the building (fixed when the building was set up), so nothing is typed: hold to check them in. Where the
 * owner decides on every new tenant ("Only me" building), a caretaker sees that instead of the button.
 */
export function PeopleWaiting() {
  const navigate = useNavigate()
  const { membership } = useAuth()
  const { isPractice, turnOff, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const role = membership?.role ?? 'caretaker'
  const base = role === 'owner' ? '/owner' : '/caretaker'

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
  const todayRef = useRef(getTodayIST())

  const detailQuery = useCheckinDetail(
    isPractice ? undefined : (pickedId ?? undefined),
  )
  const detail = detailQuery.data ?? null
  const chargesQuery = useCheckinDetail(
    isPractice || !bed ? undefined : (pickedId ?? undefined),
    {
      bedId: bed?.id ?? null,
      stayType: 'monthly',
    },
  )
  const boardQuery = useBedBoard(isPractice ? undefined : detail?.property_id)
  const approve = useApproveCheckin(pickedId ?? '', detail?.property_id)

  const person = list.find((p) => p.id === pickedId) ?? null
  const ownerOnly = Boolean(person?.owner_must_approve) && role !== 'owner'

  const vacantBeds: BedOption[] = useMemo(() => {
    if (isPractice) return PRACTICE_VACANT_BEDS
    return (boardQuery.data?.rooms ?? []).flatMap((room) =>
      room.beds
        .filter((b) => b.status === 'vacant' && b.is_active)
        .map((b) => ({
          id: b.id,
          label: `${room.label}${b.label}`,
          status: 'vacant' as const,
        })),
    )
  }, [isPractice, boardQuery.data])

  const charges: Charges | null = isPractice
    ? PRACTICE_CHECKIN_CHARGES
    : chargesQuery.data
      ? chargesQuery.data.suggested
      : null

  const sendApprove = async () => {
    if (!bed || !charges || charges.rent_paise === null) return
    if (isPractice) {
      setResult({ ok: true })
      setStep('result')
      return
    }
    try {
      await approve.mutateAsync({
        bed_id: bed.id,
        stay_type: 'monthly',
        rent_paise: charges.rent_paise,
        deposit_paise: charges.deposit_paise,
        maintenance_charge_paise: charges.maintenance_charge_paise,
        check_in_date: todayRef.current,
        expected_vacate_date: null,
        discount_request_id: null,
      })
      setResult({ ok: true })
    } catch (err) {
      setResult({ ok: false, error: getErrorMessage(err, 'Could not save') })
    }
    setStep('result')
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

  if (step === 'countdown') {
    return (
      <CancelCountdown
        seconds={5}
        onSend={() => void sendApprove()}
        onCancel={() => setStep('charges')}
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
              setBed(null)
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
        className="flex flex-1 flex-col items-center justify-center gap-6"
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

  // The fixed charges for this bed. If the bed has no rent set, the full check-in page is the place to fix that.
  const lines: { key: PhraseKey; paise: number }[] = charges
    ? (
        [
          { key: 'rent', paise: charges.rent_paise ?? 0 },
          { key: 'deposit', paise: charges.deposit_paise },
          { key: 'maintenance', paise: charges.maintenance_charge_paise },
        ] satisfies { key: PhraseKey; paise: number }[]
      ).filter((l) => l.key === 'rent' || l.paise > 0)
    : []
  const missingRent = charges !== null && charges.rent_paise === null

  return (
    <div
      data-testid="waiting-charges-step"
      className="flex flex-1 flex-col items-center justify-center gap-5"
    >
      {face}
      {bed && <span className="sm-room-number">{bed.label}</span>}
      {!charges ? (
        <Pic id="money-due" size="lg" />
      ) : missingRent ? (
        <button
          type="button"
          data-testid="waiting-no-rent"
          onClick={openFullPage}
          className={PAGER_BTN}
        >
          <ActionLabel pic="more" phrase="more" />
        </button>
      ) : (
        <>
          <dl className="w-full max-w-xs divide-y divide-line rounded-card bg-surface px-4">
            {lines.map((l) => (
              <div
                key={l.key}
                className="flex items-center justify-between py-2.5"
                data-testid={`waiting-${l.key}`}
              >
                <dt className="text-base font-semibold text-muted">
                  {getPhraseText(l.key, lang)}
                </dt>
                <dd className="sm-tabular text-lg font-bold text-ink">
                  {formatINR(l.paise)}
                </dd>
              </div>
            ))}
          </dl>
          <HoldToConfirm
            testId="waiting-confirm"
            onConfirm={() => setStep('countdown')}
          />
        </>
      )}
    </div>
  )
}
