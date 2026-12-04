import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getErrorMessage } from '@/features/residents/api'
import {
  useAddStaff,
  useStaffQuery,
  useUpdateStaff,
} from '@/features/staff/useStaff'
import { useCashLedger } from '@/features/cash/useCash'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { NumberPad } from '../parts/NumberPad'
import { ResultScreen } from '../parts/ResultScreen'
import { setupInputClass } from '../parts/setupInput'
import { Pic } from '../pics/Pic'
import { PRACTICE_CASH_LEDGER, PRACTICE_STAFF } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { useSimpleBoards } from '../useSimpleBoards'
import { getPhraseText } from '../voice/phrases'
import { speak } from '../voice/speak'
import { CashEntries } from './MyCash'
import { BigAmount } from '../parts/BigAmount'

type View =
  | 'list'
  | 'person'
  | 'name'
  | 'phone'
  | 'buildings'
  | 'added'
  | 'result'
  | 'edit-name'
  | 'edit-buildings'
  | 'cash'

interface StaffRow {
  user_id: string
  full_name: string
  phone: string
  is_active: boolean
  assigned_property_ids: string[]
}

/** An 8-digit number: easy to read out or type on a phone's number keys. */
function newPassword(): string {
  const n = new Uint32Array(1)
  crypto.getRandomValues(n)
  return String(10_000_000 + (n[0] % 90_000_000))
}

const VALID_PHONE = /^[6-9][0-9]{9}$/

/**
 * Caretakers: add one by name and phone (the app makes their password, and the owner sends the login on WhatsApp),
 * or stop and restart someone's access. Their buildings default to all of the owner's buildings.
 */
export function SetupStaff() {
  const navigate = useNavigate()
  const { isPractice, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const staffQuery = useStaffQuery()
  const { properties } = useSimpleBoards()
  const add = useAddStaff()
  const update = useUpdateStaff()

  const [view, setView] = useState<View>('list')
  const [picked, setPicked] = useState<StaffRow | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [buildingIds, setBuildingIds] = useState<string[] | null>(null)
  const [login, setLogin] = useState<{
    password: string | null
    phone: string
  } | null>(null)
  const [result, setResult] = useState<{ ok: boolean; error?: string | null }>({
    ok: false,
  })
  const [error, setError] = useState<string | null>(null)
  const ledgerQuery = useCashLedger(
    !isPractice && view === 'cash' ? picked?.user_id : undefined,
  )

  const staff: StaffRow[] = isPractice
    ? PRACTICE_STAFF
    : (Array.isArray(staffQuery.data) ? staffQuery.data : []).filter(
        (m) => m.role === 'caretaker',
      )
  const chosen = buildingIds ?? properties.map((p) => p.id)

  const save = async () => {
    setError(null)
    const password = newPassword()
    if (isPractice) {
      setLogin({ password, phone })
      setView('added')
      return
    }
    try {
      const created = await add.mutateAsync({
        full_name: name.trim(),
        phone,
        password,
        role: 'caretaker',
        property_ids: chosen,
      })
      setLogin({ password: created.existing_account ? null : password, phone })
      setView('added')
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save'))
    }
  }

  const setActive = async (row: StaffRow, active: boolean) => {
    if (isPractice) {
      setResult({ ok: true })
      setView('result')
      return
    }
    try {
      await update.mutateAsync({
        userId: row.user_id,
        body: { is_active: active },
      })
      setResult({ ok: true })
    } catch (err) {
      setResult({ ok: false, error: getErrorMessage(err, 'Could not save') })
    }
    setView('result')
  }

  // A change to someone already added: their name or their buildings. They stay on their screen with it.
  const saveEdit = async (
    body: Partial<Pick<StaffRow, 'full_name' | 'assigned_property_ids'>>,
  ) => {
    if (!picked) return
    setError(null)
    try {
      if (!isPractice)
        await update.mutateAsync({ userId: picked.user_id, body })
      setPicked({ ...picked, ...body })
      setView('person')
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save'))
    }
  }

  const back = (to: View) => (
    <button
      type="button"
      data-testid="staff-back"
      onClick={() => {
        setError(null)
        setView(to)
      }}
      className={cn(PAGER_BTN, 'self-start')}
    >
      <ActionLabel pic="back" phrase="back" />
    </button>
  )
  const next = (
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

  if (view === 'result') {
    return (
      <ResultScreen
        ok={result.ok}
        errorMessage={result.error}
        onHome={() => navigate('/owner')}
      />
    )
  }

  if (view === 'added' && login) {
    const text = login.password
      ? `NivasOS login\nPhone: ${login.phone}\nPassword: ${login.password}\n${window.location.origin}/login`
      : `NivasOS: you can now log in at ${window.location.origin}/login with your phone ${login.phone}`
    return (
      <div
        data-testid="staff-added"
        className="flex flex-1 flex-col items-center justify-center gap-4"
      >
        <Pic id="caretaker" size="xl" />
        <span className="text-center text-xl font-semibold text-ink">
          {name}
        </span>
        <span className="sm-tabular text-lg font-semibold text-muted">
          {login.phone}
        </span>
        {login.password ? (
          <span className="flex flex-col items-center gap-1">
            <span className="text-base font-semibold text-muted">
              {getPhraseText('password', lang)}
            </span>
            <span
              data-testid="staff-password"
              className="sm-tabular text-4xl font-bold tracking-widest text-ink"
            >
              {login.password}
            </span>
          </span>
        ) : (
          <p
            data-testid="staff-existing"
            className="max-w-xs text-center text-base font-semibold text-ink"
          >
            {getPhraseText('existing-account', lang)}
          </p>
        )}
        <a
          href={`https://wa.me/91${login.phone}?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="staff-send-login"
          className={cn(
            ACTION_BTN,
            'w-full max-w-xs !border-transparent bg-[var(--sm-whatsapp)]',
          )}
        >
          <ActionLabel pic="whatsapp" phrase="send-login" tone="white" />
        </a>
        <button
          type="button"
          data-testid="staff-done"
          onClick={() => navigate('/owner')}
          className={PAGER_BTN}
        >
          <ActionLabel pic="home" phrase="home" />
        </button>
      </div>
    )
  }

  if (view === 'name') {
    return (
      <div
        data-testid="staff-name-step"
        className="flex flex-1 flex-col items-center justify-center gap-4"
      >
        <Pic id="caretaker" size="xl" />
        <input
          data-testid="staff-name"
          aria-label="Name"
          autoFocus
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={setupInputClass}
        />
        {next('staff-name-next', name.trim().length < 2, () =>
          setView('phone'),
        )}
        {back('list')}
      </div>
    )
  }

  if (view === 'phone') {
    const ok = VALID_PHONE.test(phone)
    return (
      <div
        data-testid="staff-phone-step"
        className="flex flex-1 flex-col items-center justify-between gap-2"
      >
        <span className="text-lg font-semibold text-muted">
          {getPhraseText('phone-number', lang)}
        </span>
        <span
          data-testid="staff-phone"
          className="sm-tabular min-h-10 text-3xl font-bold tracking-wider text-ink"
        >
          {phone || '…'}
        </span>
        <NumberPad
          value={phone}
          onChange={setPhone}
          maxLength={10}
          testIdPrefix="phone-pad"
        />
        {error && (
          <p className="text-center text-base font-bold text-[var(--sm-cancel)]">
            {error}
          </p>
        )}
        {properties.length > 1
          ? next('staff-phone-next', !ok, () => setView('buildings'))
          : next('staff-save', !ok || add.isPending, () => void save(), 'save')}
        {back('name')}
      </div>
    )
  }

  if (view === 'edit-name' && picked) {
    return (
      <div
        data-testid="staff-edit-name-step"
        className="flex flex-1 flex-col items-center justify-center gap-4"
      >
        <Pic id="caretaker" size="xl" />
        <input
          data-testid="staff-name"
          aria-label="Name"
          autoFocus
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={setupInputClass}
        />
        {error && (
          <p className="text-center text-base font-bold text-[var(--sm-cancel)]">
            {error}
          </p>
        )}
        {next(
          'staff-edit-save',
          name.trim().length < 2 || update.isPending,
          () => void saveEdit({ full_name: name.trim() }),
          'save',
        )}
        {back('person')}
      </div>
    )
  }

  if (view === 'cash' && picked) {
    const ledger = isPractice
      ? PRACTICE_CASH_LEDGER
      : (ledgerQuery.data ?? null)
    const entries = (ledger?.entries ?? [])
      .filter((e) => !e.voided)
      .slice(0, 20)
    return (
      <div
        data-testid="staff-cash-history"
        className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-1"
      >
        <span className="flex shrink-0 items-center justify-center gap-2">
          <Pic id="caretaker" size="sm" />
          <span className="text-lg font-semibold text-ink">
            {picked.full_name}
          </span>
        </span>
        {!ledger ? (
          <div className="flex flex-1 items-center justify-center">
            <Pic id="cash" size="xl" />
          </div>
        ) : (
          <>
            <span
              data-testid="staff-cash-in-hand"
              className="flex shrink-0 justify-center"
            >
              <BigAmount
                paise={ledger.in_hand_paise}
                tone={ledger.in_hand_paise > 0 ? 'default' : 'ok'}
                interactive={false}
              />
            </span>
            <CashEntries entries={entries} />
          </>
        )}
        {back('person')}
      </div>
    )
  }

  if (view === 'buildings' || view === 'edit-buildings') {
    const editing = view === 'edit-buildings'
    return (
      <div
        data-testid="staff-buildings-step"
        className="flex flex-1 flex-col items-center justify-center gap-3"
      >
        {properties.map((p) => {
          const on = chosen.includes(p.id)
          return (
            <button
              key={p.id}
              type="button"
              data-testid={`staff-building-${p.id}`}
              aria-pressed={on}
              onClick={() =>
                setBuildingIds(
                  on ? chosen.filter((id) => id !== p.id) : [...chosen, p.id],
                )
              }
              className={cn(
                'sm-press flex min-h-16 w-full items-center gap-3 rounded-card border-2 bg-surface px-4 text-left',
                on ? 'border-[var(--sm-ok)]' : 'border-transparent',
              )}
            >
              <Pic id={on ? 'ok' : 'building'} size="sm" />
              <span className="min-w-0 flex-1 truncate text-lg font-semibold text-ink">
                {p.name}
              </span>
            </button>
          )
        })}
        {error && (
          <p className="text-center text-base font-bold text-[var(--sm-cancel)]">
            {error}
          </p>
        )}
        {editing
          ? next(
              'staff-edit-save',
              chosen.length === 0 || update.isPending,
              () => void saveEdit({ assigned_property_ids: chosen }),
              'save',
            )
          : next(
              'staff-save',
              chosen.length === 0 || add.isPending,
              () => void save(),
              'save',
            )}
        {back(editing ? 'person' : 'phone')}
      </div>
    )
  }

  if (view === 'person' && picked) {
    return (
      <div
        data-testid="staff-person"
        className="-mx-1 flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-y-auto px-1 py-1"
      >
        <Pic id="caretaker" size="xl" />
        <button
          type="button"
          data-testid="staff-edit-name"
          onClick={() => {
            setName(picked.full_name)
            setView('edit-name')
          }}
          className="sm-press flex min-h-12 items-center gap-2 rounded-card px-3"
        >
          <span className="text-center text-xl font-semibold text-ink">
            {picked.full_name}
          </span>
          <Pic
            id="setup"
            size="sm"
            variant="bare"
            className="!size-5 !text-muted"
          />
        </button>
        <div className="flex w-full max-w-xs flex-col gap-3">
          <button
            type="button"
            data-testid="staff-cash"
            onClick={() => setView('cash')}
            className={cn(ACTION_BTN, 'w-full bg-surface')}
          >
            <ActionLabel pic="cash" phrase="history" />
          </button>
          {properties.length > 1 && (
            <button
              type="button"
              data-testid="staff-edit-buildings"
              onClick={() => {
                setBuildingIds(picked.assigned_property_ids)
                setView('edit-buildings')
              }}
              className={cn(ACTION_BTN, 'w-full bg-surface')}
            >
              <ActionLabel pic="building" phrase="building" />
            </button>
          )}
        </div>
        <a
          href={`tel:${picked.phone}`}
          data-testid="staff-call"
          className={cn(ACTION_BTN, 'w-full max-w-xs bg-surface')}
        >
          <ActionLabel pic="call" phrase="call" tone="own" />
        </a>
        {picked.is_active ? (
          <HoldToConfirm
            testId="staff-stop"
            pic="cancel"
            tone="reject"
            label="stop-person"
            ariaLabel="Hold: stop access"
            onConfirm={() => void setActive(picked, false)}
          />
        ) : (
          <HoldToConfirm
            testId="staff-start"
            pic="ok"
            tone="approve"
            label="start-person"
            ariaLabel="Hold: give access again"
            onConfirm={() => void setActive(picked, true)}
          />
        )}
        {back('list')}
      </div>
    )
  }

  return (
    <div
      data-testid="staff-list"
      className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-1"
    >
      {staff.map((m) => (
        <button
          key={m.user_id}
          type="button"
          data-testid={`staff-${m.user_id}`}
          onClick={() => {
            setPicked(m)
            setView('person')
          }}
          className={cn(
            'sm-press flex min-h-20 shrink-0 items-center gap-3 rounded-card bg-surface px-4 py-3 text-left',
            !m.is_active && 'opacity-60',
          )}
        >
          <Pic id={m.is_active ? 'caretaker' : 'cancel'} size="sm" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-lg font-semibold text-ink">
              {m.full_name}
            </span>
            <span className="sm-tabular text-sm font-semibold text-muted">
              {m.phone}
            </span>
          </span>
        </button>
      ))}
      <button
        type="button"
        data-testid="staff-add"
        onClick={() => {
          void speak('add-caretaker')
          setName('')
          setPhone('')
          setBuildingIds(null)
          setView('name')
        }}
        className={cn(ACTION_BTN, 'w-full shrink-0 bg-surface')}
      >
        <ActionLabel pic="add" phrase="add-caretaker" />
      </button>
    </div>
  )
}
