import { useState } from 'react'
import { getErrorMessage } from '@/features/residents/api'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'
import { BigAmount } from '../parts/BigAmount'
import { NumberPad } from '../parts/NumberPad'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { useUpdateBuilding } from '../setupApi'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText, type PhraseKey } from '../voice/phrases'

export type LateFeeMode = 'off' | 'per_day' | 'once'

export interface BuildingRules {
  rent_due_day: number
  notice_deadline_day: number
  late_fee_mode: LateFeeMode
  late_fee_paise: number
  late_fee_cap_paise: number | null
  security_deposit_paise: number
  maintenance_charge_paise: number
  exit_deduction_paise: number
}

type DayField = 'rent_due_day' | 'notice_deadline_day'
type MoneyField =
  | 'late_fee_paise'
  | 'late_fee_cap_paise'
  | 'security_deposit_paise'
  | 'maintenance_charge_paise'
  | 'exit_deduction_paise'
type Edit =
  | { kind: 'day'; field: DayField }
  | { kind: 'money'; field: MoneyField }
  | { kind: 'late-mode' }

const LABEL: Record<DayField | MoneyField, { pic: PicId; phrase: PhraseKey }> =
  {
    rent_due_day: { pic: 'calendar', phrase: 'rent-due-day' },
    notice_deadline_day: { pic: 'bed-leaving', phrase: 'notice-day' },
    late_fee_paise: { pic: 'late-fee', phrase: 'late-fee' },
    late_fee_cap_paise: { pic: 'late-fee', phrase: 'late-fee-most' },
    security_deposit_paise: { pic: 'cash', phrase: 'deposit' },
    maintenance_charge_paise: {
      pic: 'e-maintenance_repairs',
      phrase: 'maintenance',
    },
    exit_deduction_paise: { pic: 'exit', phrase: 'exit-deduction' },
  }

const LATE_MODES: { mode: LateFeeMode; phrase: PhraseKey }[] = [
  { mode: 'off', phrase: 'no' },
  { mode: 'per_day', phrase: 'per-day' },
  { mode: 'once', phrase: 'once' },
]

/**
 * A building's money rules, each one tap to change: the day rent is due, the late fee (none, each day or one time, and
 * its most), the last day to give notice, and the deposit, maintenance and leaving charge for new tenants. Days and
 * amounts go in on the number pad.
 */
export function SetupRules({
  propertyId,
  rules,
  onBack,
}: {
  propertyId: string
  rules: BuildingRules
  onBack: () => void
}) {
  const { isPractice, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const update = useUpdateBuilding(propertyId)
  const [practice, setPractice] = useState<Partial<BuildingRules>>({})
  const [edit, setEdit] = useState<Edit | null>(null)
  const [digits, setDigits] = useState('')
  const [lateMode, setLateMode] = useState<LateFeeMode>('off')
  const [error, setError] = useState<string | null>(null)

  const r: BuildingRules = { ...rules, ...practice }

  const save = async (body: Partial<BuildingRules>) => {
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
      data-testid="rules-error"
      className="text-center text-base font-bold text-[var(--sm-cancel)]"
    >
      {error}
    </p>
  )
  const backBtn = (to: () => void) => (
    <button
      type="button"
      data-testid="rules-back"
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
      data-testid="rules-save"
      disabled={disabled || update.isPending}
      onClick={onClick}
      className={cn(
        ACTION_BTN,
        'w-full max-w-xs !border-transparent bg-[var(--sm-ok)]',
      )}
    >
      <ActionLabel pic="ok" phrase="save" tone="white" />
    </button>
  )
  const heading = (pic: PicId, phrase: PhraseKey) => (
    <span className="flex items-center gap-2">
      <Pic id={pic} size="sm" />
      <span className="text-lg font-semibold text-ink">
        {getPhraseText(phrase, lang)}
      </span>
    </span>
  )

  if (edit?.kind === 'late-mode') {
    return (
      <div
        data-testid="rules-late-mode"
        className="flex flex-1 flex-col items-center justify-center gap-4"
      >
        {heading('late-fee', 'late-fee')}
        <div className="flex w-full max-w-xs flex-col gap-3" role="group">
          {LATE_MODES.map((o) => (
            <button
              key={o.mode}
              type="button"
              data-testid={`rules-late-${o.mode}`}
              aria-pressed={r.late_fee_mode === o.mode}
              disabled={update.isPending}
              onClick={() => {
                if (o.mode === 'off') {
                  void save({ late_fee_mode: 'off' })
                } else {
                  setLateMode(o.mode)
                  setDigits(
                    r.late_fee_paise ? String(r.late_fee_paise / 100) : '',
                  )
                  setEdit({ kind: 'money', field: 'late_fee_paise' })
                }
              }}
              className={cn(
                'sm-press flex min-h-16 items-center justify-center rounded-card border-2 bg-surface text-lg font-bold text-ink',
                r.late_fee_mode === o.mode
                  ? 'border-[var(--sm-ok)]'
                  : 'border-transparent',
              )}
            >
              {getPhraseText(o.phrase, lang)}
            </button>
          ))}
        </div>
        {errorLine}
        {backBtn(() => setEdit(null))}
      </div>
    )
  }

  if (edit?.kind === 'day') {
    const day = Number(digits || '0')
    return (
      <div
        data-testid="rules-day"
        className="flex flex-1 flex-col items-center justify-between gap-2"
      >
        {heading(LABEL[edit.field].pic, LABEL[edit.field].phrase)}
        <span
          data-testid="rules-day-value"
          className="sm-tabular text-5xl font-bold text-ink"
        >
          {digits || '…'}
        </span>
        <NumberPad
          value={digits}
          onChange={setDigits}
          maxLength={2}
          testIdPrefix="rules-pad"
        />
        {errorLine}
        {saveBtn(day < 1 || day > 28, () => void save({ [edit.field]: day }))}
        {backBtn(() => setEdit(null))}
      </div>
    )
  }

  if (edit?.kind === 'money') {
    const paise = Number(digits || '0') * 100
    const isLateFee = edit.field === 'late_fee_paise'
    return (
      <div
        data-testid="rules-money"
        className="flex flex-1 flex-col items-center justify-between gap-2"
      >
        {heading(LABEL[edit.field].pic, LABEL[edit.field].phrase)}
        {isLateFee && (
          <span className="text-base font-semibold text-muted">
            {getPhraseText(lateMode === 'per_day' ? 'per-day' : 'once', lang)}
          </span>
        )}
        <BigAmount paise={paise} />
        <NumberPad
          value={digits}
          onChange={setDigits}
          maxLength={6}
          testIdPrefix="rules-pad"
        />
        {errorLine}
        {saveBtn(
          isLateFee && paise <= 0,
          () =>
            void save(
              isLateFee
                ? { late_fee_mode: lateMode, late_fee_paise: paise }
                : edit.field === 'late_fee_cap_paise'
                  ? { late_fee_cap_paise: paise > 0 ? paise : null }
                  : { [edit.field]: paise },
            ),
        )}
        {backBtn(() =>
          isLateFee ? setEdit({ kind: 'late-mode' }) : setEdit(null),
        )}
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
        <span className="sm-tabular truncate text-lg font-bold text-ink">
          {value}
        </span>
      </span>
    </button>
  )
  const editDay = (field: DayField) => {
    setDigits(String(r[field]))
    setEdit({ kind: 'day', field })
  }
  const editMoney = (field: MoneyField) => {
    const v = r[field] ?? 0
    setDigits(v ? String(v / 100) : '')
    setEdit({ kind: 'money', field })
  }
  const lateText =
    r.late_fee_mode === 'off' || !r.late_fee_paise
      ? getPhraseText('no', lang)
      : `${formatINR(r.late_fee_paise)} · ${getPhraseText(r.late_fee_mode === 'per_day' ? 'per-day' : 'once', lang)}`

  return (
    <div
      data-testid="setup-rules"
      className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-1"
    >
      {row(
        'rules-rent-day',
        'calendar',
        'rent-due-day',
        String(r.rent_due_day),
        () => editDay('rent_due_day'),
      )}
      {row('rules-late-fee', 'late-fee', 'late-fee', lateText, () =>
        setEdit({ kind: 'late-mode' }),
      )}
      {r.late_fee_mode === 'per_day' &&
        r.late_fee_paise > 0 &&
        row(
          'rules-late-cap',
          'late-fee',
          'late-fee-most',
          r.late_fee_cap_paise ? formatINR(r.late_fee_cap_paise) : '–',
          () => editMoney('late_fee_cap_paise'),
        )}
      {row(
        'rules-notice-day',
        'bed-leaving',
        'notice-day',
        String(r.notice_deadline_day),
        () => editDay('notice_deadline_day'),
      )}
      {row(
        'rules-deposit',
        'cash',
        'deposit',
        formatINR(r.security_deposit_paise),
        () => editMoney('security_deposit_paise'),
      )}
      {row(
        'rules-maintenance',
        'e-maintenance_repairs',
        'maintenance',
        formatINR(r.maintenance_charge_paise),
        () => editMoney('maintenance_charge_paise'),
      )}
      {row(
        'rules-exit',
        'exit',
        'exit-deduction',
        formatINR(r.exit_deduction_paise),
        () => editMoney('exit_deduction_paise'),
      )}
      {errorLine}
      {backBtn(onBack)}
    </div>
  )
}
