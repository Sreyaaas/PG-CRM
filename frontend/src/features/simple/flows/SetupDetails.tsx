import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getErrorMessage } from '@/features/residents/api'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'
import { BigAmount } from '../parts/BigAmount'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { NumberPad } from '../parts/NumberPad'
import { setupInputClass } from '../parts/setupInput'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { useUpdateBuilding } from '../setupApi'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText, type PhraseKey } from '../voice/phrases'

export interface BuildingDetails {
  name: string
  locality: string | null
  address: string | null
  short_term_daily_rate_paise: number | null
  fallback_upi_id: string | null
  bank_details: string | null
  house_rules: string | null
  is_active: boolean
}

type TextField =
  | 'name'
  | 'locality'
  | 'address'
  | 'fallback_upi_id'
  | 'bank_details'
  | 'house_rules'

const TEXT: Record<
  TextField,
  { pic: PicId; phrase: PhraseKey; long?: boolean; max: number }
> = {
  name: { pic: 'building', phrase: 'name', max: 120 },
  locality: { pic: 'address', phrase: 'locality', max: 120 },
  address: { pic: 'address', phrase: 'address', long: true, max: 500 },
  fallback_upi_id: { pic: 'upi-qr', phrase: 'backup-upi', max: 100 },
  bank_details: {
    pic: 'bank-details',
    phrase: 'bank-details',
    long: true,
    max: 500,
  },
  house_rules: {
    pic: 'house-rules',
    phrase: 'house-rules',
    long: true,
    max: 2000,
  },
}

const TEXT_ORDER: TextField[] = [
  'name',
  'locality',
  'address',
  'house_rules',
  'fallback_upi_id',
  'bank_details',
]

type Edit = { kind: 'text'; field: TextField } | { kind: 'daily-rate' }

/**
 * A building's own details, each one tap to change: its name, area and address, the house rules on its poster, the
 * rent per day for short stays, a backup UPI ID and bank details for tenants who cannot scan. The join QR poster opens
 * to print. A building no longer run is closed with a hold, and opened again the same way.
 */
export function SetupDetails({
  propertyId,
  details,
  onBack,
}: {
  propertyId: string
  details: BuildingDetails
  onBack: () => void
}) {
  const navigate = useNavigate()
  const { isPractice, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const update = useUpdateBuilding(propertyId)
  const [practice, setPractice] = useState<Partial<BuildingDetails>>({})
  const [edit, setEdit] = useState<Edit | null>(null)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)

  const d: BuildingDetails = { ...details, ...practice }

  const save = async (body: Partial<BuildingDetails>) => {
    setError(null)
    try {
      if (isPractice) setPractice((p) => ({ ...p, ...body }))
      else await update.mutateAsync(body)
      setEdit(null)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save'))
    }
  }

  const errorLine = error && (
    <p
      data-testid="details-error"
      className="text-center text-base font-bold text-[var(--sm-cancel)]"
    >
      {error}
    </p>
  )
  const backBtn = (to: () => void) => (
    <button
      type="button"
      data-testid="building-back"
      onClick={() => {
        setError(null)
        to()
      }}
      className={cn(PAGER_BTN, 'shrink-0 self-start')}
    >
      <ActionLabel pic="back" phrase="back" />
    </button>
  )
  const saveBtn = (disabled: boolean, onClick: () => void) => (
    <button
      type="button"
      data-testid="building-save"
      disabled={disabled || update.isPending}
      onClick={onClick}
      className={cn(
        ACTION_BTN,
        'w-full max-w-xs shrink-0 !border-transparent bg-[var(--sm-ok)]',
      )}
    >
      <ActionLabel pic="ok" phrase="save" tone="white" />
    </button>
  )
  const heading = (pic: PicId, phrase: PhraseKey) => (
    <span className="flex shrink-0 items-center gap-2">
      <Pic id={pic} size="sm" />
      <span className="text-lg font-semibold text-ink">
        {getPhraseText(phrase, lang)}
      </span>
    </span>
  )

  if (edit?.kind === 'text') {
    const t = TEXT[edit.field]
    const value = draft.trim()
    // The name cannot be empty; every other line may be cleared.
    const disabled = edit.field === 'name' && value.length === 0
    const inputProps = {
      'data-testid': 'building-text',
      'aria-label': getPhraseText(t.phrase, 'en'),
      autoFocus: true,
      maxLength: t.max,
      value: draft,
    }
    return (
      <div
        data-testid="building-text-step"
        className="flex flex-1 flex-col items-center justify-center gap-4"
      >
        {heading(t.pic, t.phrase)}
        {t.long ? (
          <textarea
            {...inputProps}
            rows={edit.field === 'house_rules' ? 7 : 4}
            onChange={(e) => setDraft(e.target.value)}
            className={cn(setupInputClass, 'text-left text-lg')}
          />
        ) : (
          <input
            {...inputProps}
            onChange={(e) => setDraft(e.target.value)}
            className={setupInputClass}
          />
        )}
        {errorLine}
        {saveBtn(
          disabled,
          () =>
            void save({
              [edit.field]: value.length > 0 ? value : null,
            }),
        )}
        {backBtn(() => setEdit(null))}
      </div>
    )
  }

  if (edit?.kind === 'daily-rate') {
    const paise = Number(draft || '0') * 100
    return (
      <div
        data-testid="building-rate-step"
        className="flex flex-1 flex-col items-center justify-between gap-2"
      >
        {heading('daily-rate', 'daily-rate')}
        <BigAmount paise={paise} />
        <NumberPad
          value={draft}
          onChange={setDraft}
          maxLength={5}
          testIdPrefix="building-pad"
        />
        {errorLine}
        {saveBtn(
          false,
          () =>
            // Nothing typed clears the rate.
            void save({
              short_term_daily_rate_paise: paise > 0 ? paise : null,
            }),
        )}
        {backBtn(() => setEdit(null))}
      </div>
    )
  }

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
        <span className="truncate text-lg font-bold text-ink">{value}</span>
      </span>
    </button>
  )
  const notSet = getPhraseText('not-set', lang)

  return (
    <div
      data-testid="building-details"
      className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-1"
    >
      {TEXT_ORDER.slice(0, 4).map((field) =>
        row(
          `building-${field}`,
          TEXT[field].pic,
          TEXT[field].phrase,
          d[field] || notSet,
          () => {
            setDraft(d[field] ?? '')
            setEdit({ kind: 'text', field })
          },
        ),
      )}
      {row(
        'building-daily-rate',
        'daily-rate',
        'daily-rate',
        d.short_term_daily_rate_paise
          ? formatINR(d.short_term_daily_rate_paise)
          : notSet,
        () => {
          const v = d.short_term_daily_rate_paise
          setDraft(v ? String(v / 100) : '')
          setEdit({ kind: 'daily-rate' })
        },
      )}
      {TEXT_ORDER.slice(4).map((field) =>
        row(
          `building-${field}`,
          TEXT[field].pic,
          TEXT[field].phrase,
          d[field] || notSet,
          () => {
            setDraft(d[field] ?? '')
            setEdit({ kind: 'text', field })
          },
        ),
      )}
      {!isPractice && (
        <button
          type="button"
          data-testid="building-poster"
          onClick={() => navigate(`/owner/properties/${propertyId}/poster`)}
          className={cn(ACTION_BTN, 'w-full shrink-0 bg-surface')}
        >
          <ActionLabel pic="poster" phrase="poster" />
        </button>
      )}
      {errorLine}
      <HoldToConfirm
        testId={d.is_active ? 'building-close' : 'building-open'}
        pic={d.is_active ? 'close-building' : 'building'}
        tone={d.is_active ? 'reject' : 'ok'}
        label={d.is_active ? 'close-building' : 'open-building'}
        ariaLabel={
          d.is_active
            ? 'Press and hold to close this building'
            : 'Press and hold to open this building'
        }
        disabled={update.isPending}
        className="shrink-0"
        onConfirm={() => void save({ is_active: !d.is_active })}
      />
      {backBtn(onBack)}
    </div>
  )
}
