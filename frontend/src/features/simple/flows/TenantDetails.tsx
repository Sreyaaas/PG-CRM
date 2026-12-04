import { useState } from 'react'
import {
  getErrorMessage,
  getTodayIST,
  useCorrectStayMutation,
  useResidentQuery,
} from '@/features/residents/api'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'
import { BigAmount } from '../parts/BigAmount'
import { NumberPad } from '../parts/NumberPad'
import { setupInputClass } from '../parts/setupInput'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { PRACTICE_TENANTS } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { useSaveProfile } from '../tenantApi'
import { getPhraseText, type PhraseKey } from '../voice/phrases'

type Police = 'pending' | 'submitted' | 'verified'
type Food = 'veg' | 'egg' | 'non_veg'
type View =
  'main' | 'photo' | 'vehicle' | 'joined' | 'left' | 'rent' | 'deposit'

interface Details {
  fullName: string
  selfieUrl: string | null
  idDocUrl: string | null
  police: Police
  food: Food | null
  vehicle: string | null
  stayId: string | null
  joined: string | null
  rentPaise: number
  depositPaise: number
  /** Someone who moved out: their last stay, the day they joined it and the day they left. */
  pastStayId: string | null
  pastJoined: string | null
  left: string | null
}

const POLICE: { value: Police; phrase: PhraseKey }[] = [
  { value: 'pending', phrase: 'not-done' },
  { value: 'submitted', phrase: 'submitted' },
  { value: 'verified', phrase: 'verified' },
]
const FOOD: { value: Food; phrase: PhraseKey }[] = [
  { value: 'veg', phrase: 'veg' },
  { value: 'egg', phrase: 'egg' },
  { value: 'non_veg', phrase: 'non-veg' },
]

/** India's number plates: letters and digits only, kept in capitals. */
const cleanPlate = (s: string) =>
  s
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12)

/**
 * A tenant's details behind the card: their ID photos, police check and food (one tap each saves), vehicle number,
 * and for the owner the day they joined, their agreed rent and deposit (fixed on a number pad).
 */
export function TenantDetails({
  residentId,
  isOwner,
  onBack,
}: {
  residentId: string
  isOwner: boolean
  onBack: () => void
}) {
  const { isPractice, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const residentQuery = useResidentQuery(isPractice ? undefined : residentId)
  const saveProfile = useSaveProfile(residentId)
  const correctStay = useCorrectStayMutation(residentId)

  const [view, setView] = useState<View>('main')
  const [photo, setPhoto] = useState<string | null>(null)
  const [vehicle, setVehicle] = useState('')
  const [joined, setJoined] = useState('')
  const [rupees, setRupees] = useState('')
  const [error, setError] = useState<string | null>(null)
  // Practice: what the owner changed, kept on this screen only.
  const [practice, setPractice] = useState<Partial<Details>>({})

  let data: Details | null = null
  if (isPractice) {
    const t = PRACTICE_TENANTS[residentId]
    if (t)
      data = {
        fullName: t.full_name,
        selfieUrl: null,
        idDocUrl: null,
        police: 'pending',
        food: null,
        vehicle: null,
        stayId: t.stay.id,
        joined: '2026-06-01',
        rentPaise: 850000,
        depositPaise: 1700000,
        pastStayId: null,
        pastJoined: null,
        left: null,
        ...practice,
      }
  } else if (residentQuery.data) {
    const r = residentQuery.data
    data = {
      fullName: r.full_name,
      selfieUrl: r.selfie_url,
      idDocUrl: r.id_doc_url,
      police: r.police_verification_status as Police,
      food: (r.food_preference as Food | null) ?? null,
      vehicle: r.vehicle_number,
      stayId: r.current_stay?.id ?? null,
      joined: r.current_stay?.check_in_date ?? null,
      rentPaise: r.current_stay?.rent_paise ?? 0,
      depositPaise: r.current_stay?.deposit_paise ?? 0,
      pastStayId: r.current_stay ? null : (r.past_stays[0]?.id ?? null),
      pastJoined: r.current_stay
        ? null
        : (r.past_stays[0]?.check_in_date ?? null),
      left: r.current_stay
        ? null
        : (r.past_stays[0]?.actual_vacate_date ?? null),
    }
  }

  if (!data) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="details" size="xl" />
      </div>
    )
  }
  const d = data

  const busy = saveProfile.isPending || correctStay.isPending
  const run = async (save: () => Promise<unknown>, local: Partial<Details>) => {
    setError(null)
    try {
      if (isPractice) setPractice((p) => ({ ...p, ...local }))
      else await save()
      setView('main')
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save'))
    }
  }
  const setPolice = (police: Police) =>
    void run(
      () =>
        saveProfile.mutateAsync({
          police_verification_status: police,
          police_verification_date: police === 'pending' ? null : getTodayIST(),
        }),
      { police },
    )
  const setFood = (food: Food) => {
    const next = d.food === food ? null : food
    void run(() => saveProfile.mutateAsync({ food_preference: next }), {
      food: next,
    })
  }
  const fixStay = (
    body: {
      check_in_date?: string
      actual_vacate_date?: string
      rent_paise?: number
      deposit_paise?: number
    },
    local: Partial<Details>,
    stayId = d.stayId,
  ) =>
    void run(
      () => correctStay.mutateAsync({ stayId: stayId ?? '', body }),
      local,
    )

  const errorLine = error && (
    <p
      data-testid="details-error"
      className="text-center text-base font-bold text-[var(--sm-cancel)]"
    >
      {error}
    </p>
  )
  const backTo = (to: () => void) => (
    <button
      type="button"
      data-testid="details-back"
      onClick={to}
      className={cn(PAGER_BTN, 'shrink-0 self-start')}
    >
      <ActionLabel pic="back" phrase="back" />
    </button>
  )
  const saveBtn = (testId: string, disabled: boolean, onClick: () => void) => (
    <button
      type="button"
      data-testid={testId}
      disabled={disabled || busy}
      onClick={onClick}
      className={cn(
        ACTION_BTN,
        'w-full max-w-xs !border-transparent bg-[var(--sm-ok)]',
      )}
    >
      <ActionLabel pic="ok" phrase="save" tone="white" />
    </button>
  )
  const toMain = () => {
    setError(null)
    setView('main')
  }

  if (view === 'photo' && photo) {
    return (
      <div
        data-testid="details-photo"
        className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4"
      >
        <img
          src={photo}
          alt=""
          className="max-h-full min-h-0 w-full flex-1 rounded-card object-contain"
        />
        {backTo(toMain)}
      </div>
    )
  }

  if (view === 'vehicle') {
    return (
      <div
        data-testid="details-vehicle"
        className="flex flex-1 flex-col items-center justify-center gap-4"
      >
        <Pic id="vehicle" size="xl" />
        <span className="text-lg font-semibold text-ink">
          {getPhraseText('vehicle', lang)}
        </span>
        <input
          data-testid="details-vehicle-input"
          aria-label="Vehicle number"
          autoFocus
          autoCapitalize="characters"
          spellCheck={false}
          value={vehicle}
          onChange={(e) => setVehicle(cleanPlate(e.target.value))}
          className={cn(setupInputClass, 'uppercase tracking-wider')}
        />
        {errorLine}
        {saveBtn(
          'details-vehicle-save',
          false,
          () =>
            void run(
              () =>
                saveProfile.mutateAsync({ vehicle_number: vehicle || null }),
              { vehicle: vehicle || null },
            ),
        )}
        {backTo(toMain)}
      </div>
    )
  }

  if (view === 'joined') {
    return (
      <div
        data-testid="details-joined"
        className="flex flex-1 flex-col items-center justify-center gap-4"
      >
        <Pic id="calendar" size="xl" />
        <span className="text-lg font-semibold text-ink">
          {getPhraseText('joined-on', lang)}
        </span>
        <input
          type="date"
          data-testid="details-joined-input"
          aria-label="Joined on"
          max={getTodayIST()}
          value={joined}
          onChange={(e) => setJoined(e.target.value)}
          className={setupInputClass}
        />
        {errorLine}
        {saveBtn('details-joined-save', !joined || joined === d.joined, () =>
          fixStay({ check_in_date: joined }, { joined }),
        )}
        {backTo(toMain)}
      </div>
    )
  }

  if (view === 'left') {
    return (
      <div
        data-testid="details-left"
        className="flex flex-1 flex-col items-center justify-center gap-4"
      >
        <Pic id="exit" size="xl" />
        <span className="text-lg font-semibold text-ink">
          {getPhraseText('left-on', lang)}
        </span>
        <input
          type="date"
          data-testid="details-left-input"
          aria-label="Left on"
          min={d.pastJoined ?? undefined}
          max={getTodayIST()}
          value={joined}
          onChange={(e) => setJoined(e.target.value)}
          className={setupInputClass}
        />
        {errorLine}
        {saveBtn('details-left-save', !joined || joined === d.left, () =>
          fixStay(
            { actual_vacate_date: joined },
            { left: joined },
            d.pastStayId,
          ),
        )}
        {backTo(toMain)}
      </div>
    )
  }

  if (view === 'rent' || view === 'deposit') {
    const paise = Number(rupees || '0') * 100
    return (
      <div
        data-testid={`details-${view}`}
        className="flex flex-1 flex-col items-center justify-between gap-2"
      >
        <span className="flex items-center gap-2">
          <Pic id={view === 'rent' ? 'money-due' : 'cash'} size="sm" />
          <span className="text-lg font-semibold text-ink">
            {getPhraseText(view, lang)}
          </span>
        </span>
        <BigAmount paise={paise} />
        <NumberPad
          value={rupees}
          onChange={setRupees}
          maxLength={7}
          testIdPrefix="details-pad"
        />
        {errorLine}
        {saveBtn('details-money-save', view === 'rent' && paise <= 0, () =>
          view === 'rent'
            ? fixStay({ rent_paise: paise }, { rentPaise: paise })
            : fixStay({ deposit_paise: paise }, { depositPaise: paise }),
        )}
        {backTo(toMain)}
      </div>
    )
  }

  const dateText = (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString(`${lang}-IN`, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  const photos = [d.selfieUrl, d.idDocUrl].filter((u): u is string => !!u)
  const row = (
    testId: string,
    pic: PicId,
    phrase: PhraseKey,
    value: string,
    onClick: () => void,
  ) => (
    <button
      type="button"
      data-testid={testId}
      disabled={busy}
      onClick={() => {
        setError(null)
        onClick()
      }}
      className="sm-press flex min-h-16 shrink-0 items-center gap-3 rounded-card bg-surface px-4 py-2 text-left"
    >
      <Pic id={pic} size="sm" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-semibold text-muted">
          {getPhraseText(phrase, lang)}
        </span>
        <span className="sm-tabular truncate text-lg font-bold text-ink">
          {value}
        </span>
      </span>
    </button>
  )
  const choices = <T extends string>(
    testPrefix: string,
    options: { value: T; phrase: PhraseKey }[],
    current: T | null,
    onPick: (v: T) => void,
  ) => (
    <div className="grid grid-cols-3 gap-2" role="group">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          data-testid={`${testPrefix}-${o.value}`}
          aria-pressed={current === o.value}
          disabled={busy}
          onClick={() => onPick(o.value)}
          className={cn(
            'sm-press flex min-h-14 min-w-0 items-center justify-center rounded-card border-2 bg-surface px-0.5 text-center text-sm font-bold leading-tight text-ink [overflow-wrap:anywhere]',
            current === o.value
              ? 'border-[var(--sm-ok)]'
              : 'border-transparent',
          )}
        >
          {getPhraseText(o.phrase, lang)}
        </button>
      ))}
    </div>
  )
  const heading = (pic: PicId, phrase: PhraseKey) => (
    <span className="flex items-center gap-2 text-base font-semibold text-muted">
      <Pic id={pic} size="sm" variant="bare" className="!size-6" />
      {getPhraseText(phrase, lang)}
    </span>
  )

  return (
    <div
      data-testid="tenant-details"
      className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-1"
    >
      <span className="shrink-0 text-center text-xl font-semibold text-ink">
        {d.fullName}
      </span>

      {photos.length > 0 && (
        <div className="flex shrink-0 flex-col gap-2">
          {heading('details', 'id-photos')}
          <div className="grid grid-cols-2 gap-3">
            {photos.map((url, i) => (
              <button
                key={url}
                type="button"
                data-testid={`details-photo-${i}`}
                onClick={() => {
                  setPhoto(url)
                  setView('photo')
                }}
                className="sm-press aspect-[4/3] overflow-hidden rounded-card bg-surface"
              >
                <img src={url} alt="" className="size-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex shrink-0 flex-col gap-2">
        {heading('police-check', 'police-check')}
        {choices('details-police', POLICE, d.police, setPolice)}
      </div>

      <div className="flex shrink-0 flex-col gap-2">
        {heading('food', 'food')}
        {choices('details-food', FOOD, d.food, setFood)}
      </div>

      {row(
        'details-vehicle-btn',
        'vehicle',
        'vehicle',
        d.vehicle ?? getPhraseText('not-set', lang),
        () => {
          setVehicle(d.vehicle ?? '')
          setView('vehicle')
        },
      )}

      {isOwner && d.stayId && (
        <>
          {row(
            'details-joined-btn',
            'calendar',
            'joined-on',
            d.joined ? dateText(d.joined) : '…',
            () => {
              setJoined(d.joined ?? '')
              setView('joined')
            },
          )}
          {row(
            'details-rent-btn',
            'money-due',
            'rent',
            formatINR(d.rentPaise),
            () => {
              setRupees(String(d.rentPaise / 100))
              setView('rent')
            },
          )}
          {row(
            'details-deposit-btn',
            'cash',
            'deposit',
            formatINR(d.depositPaise),
            () => {
              setRupees(String(d.depositPaise / 100))
              setView('deposit')
            },
          )}
        </>
      )}
      {isOwner &&
        d.pastStayId &&
        row(
          'details-left-btn',
          'exit',
          'left-on',
          d.left ? dateText(d.left) : '…',
          () => {
            setJoined(d.left ?? '')
            setView('left')
          },
        )}
      {errorLine}
      {backTo(onBack)}
    </div>
  )
}
