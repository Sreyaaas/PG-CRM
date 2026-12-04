import { useState } from 'react'
import { getErrorMessage } from '@/features/residents/api'
import type { BoardBed, BoardRoom } from '@/features/rooms/api'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'
import { BigAmount } from '../parts/BigAmount'
import { NumberPad } from '../parts/NumberPad'
import { setupInputClass } from '../parts/setupInput'
import { Pic } from '../pics/Pic'
import { useAddBed, useUpdateBed, useUpdateRoom } from '../setupApi'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText, type PhraseKey } from '../voice/phrases'

type View =
  | 'main'
  | 'number'
  | 'floor'
  | 'bed'
  | 'bed-name'
  | 'bed-rent'
  | 'new-bed-name'
  | 'new-bed-rent'

/** The next bed letter after the room's last one: A, B, C… (or 1, 2, 3… when beds are numbered). */
function nextBedLabel(beds: BoardBed[]): string {
  const labels = beds.map((b) => b.label)
  if (labels.length && labels.every((l) => /^\d+$/.test(l)))
    return String(Math.max(...labels.map(Number)) + 1)
  for (let i = 0; i < 26; i++) {
    const l = String.fromCharCode(65 + i)
    if (!labels.includes(l)) return l
  }
  return String(labels.length + 1)
}

/**
 * One room in setup: its number, floor and AC, and each bed with its own rent and whether it is in use. A bed can be
 * added; "rent for all beds" sets every bed at once. A bed someone sleeps in can't be taken out of use (the server
 * says so).
 */
export function SetupRoom({
  room,
  onAllRent,
  onBack,
}: {
  room: BoardRoom
  onAllRent: () => void
  onBack: () => void
}) {
  const { isPractice, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const updateRoom = useUpdateRoom()
  const addBed = useAddBed()
  const updateBed = useUpdateBed()
  const busy = updateRoom.isPending || addBed.isPending || updateBed.isPending

  const [view, setView] = useState<View>('main')
  const [draft, setDraft] = useState('')
  const [bedId, setBedId] = useState<string | null>(null)
  const [newLabel, setNewLabel] = useState('')
  const [error, setError] = useState<string | null>(null)
  // Practice: changes stay on this screen only.
  const [local, setLocal] = useState<Partial<BoardRoom>>({})

  const r: BoardRoom = { ...room, ...local }
  const beds = r.beds
  const bed = beds.find((b) => b.id === bedId) ?? null

  const run = async (
    save: () => Promise<unknown>,
    practice: Partial<BoardRoom>,
    next: View = 'main',
  ) => {
    setError(null)
    try {
      if (isPractice) setLocal((l) => ({ ...l, ...practice }))
      else await save()
      setView(next)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save'))
    }
  }
  const patchBed = (body: Partial<BoardBed>) =>
    bed
      ? run(
          () => updateBed.mutateAsync({ bedId: bed.id, body }),
          { beds: beds.map((b) => (b.id === bed.id ? { ...b, ...body } : b)) },
          'bed',
        )
      : undefined

  const errorLine = error && (
    <p
      data-testid="room-error"
      className="text-center text-base font-bold text-[var(--sm-cancel)]"
    >
      {error}
    </p>
  )
  const backBtn = (to: () => void) => (
    <button
      type="button"
      data-testid="room-back"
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
      data-testid="room-save"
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
  const textStep = (
    testId: string,
    phrase: PhraseKey,
    onSave: () => void,
    back: () => void,
  ) => (
    <div
      data-testid={testId}
      className="flex flex-1 flex-col items-center justify-center gap-4"
    >
      <span className="text-lg font-semibold text-ink">
        {getPhraseText(phrase, lang)}
      </span>
      <input
        data-testid="room-text"
        aria-label={getPhraseText(phrase, 'en')}
        autoFocus
        maxLength={20}
        value={draft}
        onChange={(e) => setDraft(e.target.value.toUpperCase())}
        className={cn(setupInputClass, 'uppercase')}
      />
      {errorLine}
      {saveBtn(draft.trim().length === 0, onSave)}
      {backBtn(back)}
    </div>
  )
  const padStep = (
    testId: string,
    phrase: PhraseKey,
    money: boolean,
    disabled: boolean,
    onSave: () => void,
    back: () => void,
  ) => (
    <div
      data-testid={testId}
      className="flex flex-1 flex-col items-center justify-between gap-2"
    >
      <span className="text-lg font-semibold text-ink">
        {getPhraseText(phrase, lang)}
      </span>
      {money ? (
        <BigAmount paise={Number(draft || '0') * 100} />
      ) : (
        <span className="sm-tabular text-5xl font-bold text-ink">
          {draft || '0'}
        </span>
      )}
      <NumberPad
        value={draft}
        onChange={setDraft}
        maxLength={money ? 6 : 2}
        testIdPrefix="room-pad"
      />
      {errorLine}
      {saveBtn(disabled, onSave)}
      {backBtn(back)}
    </div>
  )

  if (view === 'number')
    return textStep(
      'room-number-step',
      'room-number',
      () => {
        const label = draft.trim()
        void run(
          () => updateRoom.mutateAsync({ roomId: r.id, body: { label } }),
          { label },
        )
      },
      () => setView('main'),
    )

  if (view === 'floor')
    return padStep(
      'room-floor-step',
      'floor',
      false,
      false,
      () => {
        const floor = Number(draft || '0')
        void run(
          () => updateRoom.mutateAsync({ roomId: r.id, body: { floor } }),
          { floor },
        )
      },
      () => setView('main'),
    )

  if (view === 'bed-name' && bed)
    return textStep(
      'bed-name-step',
      'bed-name',
      () => void patchBed({ label: draft.trim() }),
      () => setView('bed'),
    )

  if (view === 'bed-rent' && bed)
    return padStep(
      'bed-rent-step',
      'rent',
      true,
      Number(draft || '0') <= 0,
      () => void patchBed({ base_rent_paise: Number(draft) * 100 }),
      () => setView('bed'),
    )

  if (view === 'new-bed-name')
    return textStep(
      'new-bed-name-step',
      'bed-name',
      () => {
        setNewLabel(draft.trim())
        const rent = beds.find((b) => b.is_active)?.base_rent_paise ?? 0
        setDraft(rent ? String(rent / 100) : '')
        setView('new-bed-rent')
      },
      () => setView('main'),
    )

  if (view === 'new-bed-rent')
    return padStep(
      'new-bed-rent-step',
      'rent',
      true,
      Number(draft || '0') <= 0,
      () => {
        const rentPaise = Number(draft) * 100
        void run(
          () =>
            addBed.mutateAsync({ roomId: r.id, label: newLabel, rentPaise }),
          {
            beds: [
              ...beds,
              {
                id: `practice-${newLabel}`,
                label: newLabel,
                status: 'vacant',
                base_rent_paise: rentPaise,
                is_active: true,
                stay: null,
              } as BoardBed,
            ],
          },
        )
      },
      () => setView('new-bed-name'),
    )

  if (view === 'bed' && bed) {
    const taken = bed.stay !== null && bed.stay !== undefined
    return (
      <div
        data-testid="bed-step"
        className="flex flex-1 flex-col items-center justify-center gap-4"
      >
        <span className="flex items-center gap-2">
          <span className="sm-room-number">{r.label}</span>
          <Pic id={bed.is_active ? 'bed-empty' : 'cancel'} size="sm" />
          <span className="text-2xl font-bold text-ink">{bed.label}</span>
        </span>
        <button
          type="button"
          data-testid="bed-rent-btn"
          onClick={() => {
            setDraft(String(bed.base_rent_paise / 100))
            setView('bed-rent')
          }}
          className="sm-press flex min-h-16 w-full items-center gap-3 rounded-card bg-surface px-4 text-left"
        >
          <Pic id="money-due" size="sm" />
          <span className="flex flex-1 flex-col">
            <span className="text-sm font-semibold text-muted">
              {getPhraseText('rent', lang)}
            </span>
            <span className="sm-tabular text-lg font-bold text-ink">
              {formatINR(bed.base_rent_paise)}
            </span>
          </span>
        </button>
        <button
          type="button"
          data-testid="bed-name-btn"
          onClick={() => {
            setDraft(bed.label)
            setView('bed-name')
          }}
          className="sm-press flex min-h-16 w-full items-center gap-3 rounded-card bg-surface px-4 text-left"
        >
          <Pic id="details" size="sm" />
          <span className="flex flex-1 flex-col">
            <span className="text-sm font-semibold text-muted">
              {getPhraseText('bed-name', lang)}
            </span>
            <span className="text-lg font-bold text-ink">{bed.label}</span>
          </span>
        </button>
        <div className="grid w-full grid-cols-2 gap-3" role="group">
          {(
            [
              { on: true, phrase: 'bed-on', testId: 'bed-on' },
              { on: false, phrase: 'bed-off', testId: 'bed-off' },
            ] as const
          ).map((o) => (
            <button
              key={o.testId}
              type="button"
              data-testid={o.testId}
              aria-pressed={bed.is_active === o.on}
              disabled={busy || (!o.on && taken)}
              onClick={() =>
                bed.is_active !== o.on && void patchBed({ is_active: o.on })
              }
              className={cn(
                'sm-press flex min-h-16 flex-col items-center justify-center gap-1 rounded-card border-2 bg-surface p-2 disabled:opacity-40',
                bed.is_active === o.on
                  ? 'border-[var(--sm-ok)]'
                  : 'border-transparent',
              )}
            >
              <Pic id={o.on ? 'bed-empty' : 'cancel'} size="sm" />
              <span className="text-center text-sm font-bold leading-tight text-ink">
                {getPhraseText(o.phrase, lang)}
              </span>
            </button>
          ))}
        </div>
        {errorLine}
        {backBtn(() => setView('main'))}
      </div>
    )
  }

  const row = (
    testId: string,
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
      className="sm-press flex min-h-14 flex-col justify-center rounded-card bg-surface px-3 py-1.5 text-left"
    >
      <span className="text-sm font-semibold text-muted">
        {getPhraseText(phrase, lang)}
      </span>
      <span className="sm-tabular truncate text-lg font-bold text-ink">
        {value}
      </span>
    </button>
  )

  return (
    <div
      data-testid="setup-room"
      className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-1"
    >
      <div className="grid shrink-0 grid-cols-2 gap-3">
        {row('room-number-btn', 'room-number', r.label, () => {
          setDraft(r.label)
          setView('number')
        })}
        {row('room-floor-btn', 'floor', String(r.floor ?? 0), () => {
          setDraft(r.floor ? String(r.floor) : '')
          setView('floor')
        })}
      </div>
      <div className="grid shrink-0 grid-cols-2 gap-3" role="group">
        {(
          [
            { ac: true, phrase: 'ac' },
            { ac: false, phrase: 'no-ac' },
          ] as const
        ).map((o) => (
          <button
            key={o.phrase}
            type="button"
            data-testid={`room-${o.phrase}`}
            aria-pressed={r.is_ac === o.ac}
            disabled={busy}
            onClick={() =>
              r.is_ac !== o.ac &&
              void run(
                () =>
                  updateRoom.mutateAsync({
                    roomId: r.id,
                    body: { is_ac: o.ac },
                  }),
                { is_ac: o.ac },
              )
            }
            className={cn(
              'sm-press flex min-h-12 items-center justify-center rounded-card border-2 bg-surface text-base font-bold text-ink',
              r.is_ac === o.ac ? 'border-[var(--sm-ok)]' : 'border-transparent',
            )}
          >
            {getPhraseText(o.phrase, lang)}
          </button>
        ))}
      </div>

      {beds.map((b) => (
        <button
          key={b.id}
          type="button"
          data-testid={`room-bed-${b.label}`}
          onClick={() => {
            setError(null)
            setBedId(b.id)
            setView('bed')
          }}
          className={cn(
            'sm-press flex min-h-14 shrink-0 items-center gap-3 rounded-card bg-surface px-3 py-1.5 text-left',
            !b.is_active && 'opacity-60',
          )}
        >
          <Pic id={b.is_active ? 'bed-empty' : 'cancel'} size="sm" />
          <span className="min-w-0 flex-1 truncate text-lg font-bold text-ink">
            {b.label}
          </span>
          <span className="sm-tabular shrink-0 text-lg font-semibold text-muted">
            {formatINR(b.base_rent_paise)}
          </span>
        </button>
      ))}

      <button
        type="button"
        data-testid="room-add-bed"
        onClick={() => {
          setError(null)
          setDraft(nextBedLabel(beds))
          setView('new-bed-name')
        }}
        className={cn(ACTION_BTN, 'w-full shrink-0 bg-surface')}
      >
        <ActionLabel pic="add-bed" phrase="add-bed" />
      </button>
      <button
        type="button"
        data-testid="room-all-rent"
        onClick={onAllRent}
        className={cn(ACTION_BTN, 'w-full shrink-0 bg-surface')}
      >
        <ActionLabel pic="money-due" phrase="rent" />
      </button>
      {errorLine}
      {backBtn(onBack)}
    </div>
  )
}
