import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  errorMessage,
  usePaymentDecision,
  useUnverifiedPayments,
  useUploadStatement,
  type CsvImportResult,
  type StatementSource,
} from '@/features/reconciliation/api'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'
import { AllClear } from '../parts/AllClear'
import { BigAmount } from '../parts/BigAmount'
import { CancelCountdown } from '../parts/CancelCountdown'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { ResultScreen } from '../parts/ResultScreen'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { PRACTICE_UNVERIFIED } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText } from '../voice/phrases'
import { sayAmount, speak, type PhraseKey } from '../voice/speak'

/** What the flag says on the payment, in the full app's words, since the owner types nothing here. */
const NOT_RECEIVED_REASON = 'Owner: the money did not come'

const SOURCES: { source: StatementSource; label: string }[] = [
  { source: 'phonepe_business', label: 'PhonePe' },
  { source: 'paytm_business', label: 'Paytm' },
  { source: 'bank_statement', label: 'Bank' },
]

interface UpiRow {
  id: string
  resident_name: string
  amount_paise: number
  received_at: string
  received_by_name: string | null
}

type View = 'list' | 'person' | 'countdown' | 'result' | 'upload' | 'uploaded'

/**
 * UPI money the caretaker logged that no bank statement has shown yet (3 days or older). The owner checks their bank
 * or UPI app and says "money came" or "did not come"; nothing to type. A bank statement file, when they have one,
 * checks them all at once.
 */
export function UpiCheck() {
  const navigate = useNavigate()
  const { isPractice, prefs, turnOff } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const query = useUnverifiedPayments(!isPractice)
  const decide = usePaymentDecision()
  const upload = useUploadStatement()
  const fileRef = useRef<HTMLInputElement>(null)

  const [view, setView] = useState<View>('list')
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [action, setAction] = useState<'verify' | 'flag'>('verify')
  const [source, setSource] = useState<StatementSource>('phonepe_business')
  const [result, setResult] = useState<{ ok: boolean; error?: string | null }>({
    ok: false,
  })
  const [counts, setCounts] = useState<CsvImportResult | null>(null)

  const rows: UpiRow[] = isPractice ? PRACTICE_UNVERIFIED : (query.data ?? [])
  const current = rows.find((r) => r.id === pickedId) ?? null

  useEffect(() => {
    if (view === 'person' && current) void sayAmount(current.amount_paise)
  }, [view, current])

  const dateText = (iso: string) =>
    new Intl.DateTimeFormat(`${lang}-IN`, {
      day: 'numeric',
      month: 'short',
      timeZone: 'Asia/Kolkata',
    }).format(new Date(iso))

  const send = async () => {
    if (!current) return
    if (isPractice) {
      setResult({ ok: true })
      setView('result')
      return
    }
    try {
      await decide.mutateAsync(
        action === 'verify'
          ? { paymentId: current.id, action: 'verify' }
          : {
              paymentId: current.id,
              action: 'flag',
              reason: NOT_RECEIVED_REASON,
            },
      )
      setResult({ ok: true })
    } catch (err) {
      setResult({ ok: false, error: errorMessage(err, 'Could not save') })
    }
    setView('result')
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    if (isPractice) {
      setCounts({
        import_id: 'practice',
        row_count: 4,
        matched_count: 3,
        mismatch_count: 1,
        unmatched_count: 0,
      })
      setView('uploaded')
      return
    }
    try {
      setCounts(await upload.mutateAsync({ source, file }))
      setView('uploaded')
    } catch (err) {
      setResult({
        ok: false,
        error: errorMessage(err, 'Could not read the file'),
      })
      setView('result')
    }
  }

  if (view === 'result') {
    return (
      <ResultScreen
        ok={result.ok}
        errorMessage={result.error}
        onHome={() => navigate('/owner')}
      />
    )
  }

  if (view === 'countdown') {
    return (
      <CancelCountdown
        seconds={5}
        onSend={() => void send()}
        onCancel={() => setView('person')}
      />
    )
  }

  const fullPage = (
    <button
      type="button"
      data-testid="upi-full-page"
      onClick={() => {
        turnOff()
        navigate('/owner/money/reconcile')
      }}
      className={cn(PAGER_BTN, 'self-end')}
    >
      <ActionLabel pic="more" phrase="more" />
    </button>
  )

  if (view === 'uploaded' && counts) {
    const tiles: {
      key: PhraseKey
      pic: PicId
      n: number
      paint: string
      testId: string
    }[] = [
      {
        key: 'matched',
        pic: 'ok',
        n: counts.matched_count,
        paint: 'var(--sm-ok)',
        testId: 'upi-matched',
      },
      {
        key: 'amount-wrong',
        pic: 'money-due',
        n: counts.mismatch_count,
        paint: 'var(--sm-money-due)',
        testId: 'upi-mismatch',
      },
      {
        key: 'not-logged',
        pic: 'cancel',
        n: counts.unmatched_count,
        paint: 'var(--sm-neutral)',
        testId: 'upi-unmatched',
      },
    ]
    return (
      <div
        data-testid="upi-uploaded"
        className="flex flex-1 flex-col justify-center gap-3"
      >
        {tiles.map((t) => (
          <div
            key={t.key}
            data-testid={t.testId}
            className="sm-card flex min-h-16 items-center gap-3 px-4 py-2"
            style={{ '--card-paint': t.paint } as CSSProperties}
          >
            <Pic id={t.pic} size="sm" />
            <span className="min-w-0 flex-1 truncate text-base font-semibold text-ink">
              {getPhraseText(t.key, lang)}
            </span>
            <span className="sm-tabular text-2xl font-bold text-ink">
              {t.n}
            </span>
          </div>
        ))}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            data-testid="upi-back"
            onClick={() => setView('list')}
            className={PAGER_BTN}
          >
            <ActionLabel pic="back" phrase="back" />
          </button>
          {/* What differs, row by row, needs the full page. */}
          {counts.mismatch_count + counts.unmatched_count > 0 &&
            !isPractice &&
            fullPage}
        </div>
      </div>
    )
  }

  if (view === 'upload') {
    return (
      <div
        data-testid="upi-upload"
        className="flex flex-1 flex-col items-center justify-center gap-4"
      >
        <Pic id="upi-check" size="xl" />
        <span className="text-center text-lg font-semibold text-ink">
          {getPhraseText('bank-statement', lang)}
        </span>
        <div className="grid w-full grid-cols-3 gap-2" role="group">
          {SOURCES.map((s) => (
            <button
              key={s.source}
              type="button"
              data-testid={`upi-source-${s.source}`}
              aria-pressed={source === s.source}
              onClick={() => setSource(s.source)}
              className={cn(
                'sm-press flex min-h-16 items-center justify-center rounded-card border-2 bg-surface px-2 text-base font-bold text-ink',
                source === s.source
                  ? 'border-[var(--sm-ok)]'
                  : 'border-transparent',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          data-testid="upi-file"
          className="hidden"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        <button
          type="button"
          data-testid="upi-pick-file"
          disabled={upload.isPending}
          onClick={() => fileRef.current?.click()}
          className={cn(
            ACTION_BTN,
            'w-full max-w-xs !border-transparent bg-[var(--sm-ok)]',
          )}
        >
          <ActionLabel pic="upi-check" phrase="bank-statement" tone="white" />
        </button>
        <button
          type="button"
          data-testid="upi-back"
          onClick={() => setView('list')}
          className={cn(PAGER_BTN, 'self-start')}
        >
          <ActionLabel pic="back" phrase="back" />
        </button>
      </div>
    )
  }

  if (view === 'person' && current) {
    return (
      <div
        data-testid="upi-person"
        className="flex flex-1 flex-col items-center justify-between gap-3 py-2"
      >
        <div className="flex flex-col items-center gap-2">
          <Pic id="upi-qr" size="lg" />
          <span
            data-testid="upi-name"
            className="text-center text-xl font-semibold text-ink"
          >
            {current.resident_name}
          </span>
          <span className="flex items-center gap-2 text-base font-semibold text-muted">
            <Pic
              id="calendar"
              size="sm"
              variant="bare"
              className="!size-6 !text-muted"
            />
            {dateText(current.received_at)}
            {current.received_by_name && (
              <>
                <Pic
                  id="caretaker"
                  size="sm"
                  variant="bare"
                  className="!size-6 !text-muted"
                />
                {current.received_by_name}
              </>
            )}
          </span>
        </div>
        <BigAmount paise={current.amount_paise} />
        {/* One above the other: "did not come" is a long phrase in Tamil and Telugu. */}
        <div className="flex w-full flex-col gap-3">
          <HoldToConfirm
            testId="upi-came"
            pic="approve"
            tone="approve"
            label="money-came"
            ariaLabel="Hold: money came"
            className="max-w-none"
            onConfirm={() => {
              setAction('verify')
              setView('countdown')
            }}
          />
          <HoldToConfirm
            testId="upi-not-came"
            pic="reject"
            tone="reject"
            label="not-came"
            ariaLabel="Hold: money did not come"
            className="max-w-none"
            onConfirm={() => {
              setAction('flag')
              setView('countdown')
            }}
          />
        </div>
        <button
          type="button"
          data-testid="upi-back"
          onClick={() => setView('list')}
          className={cn(PAGER_BTN, 'self-start')}
        >
          <ActionLabel pic="back" phrase="back" />
        </button>
      </div>
    )
  }

  if (!isPractice && query.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="upi-check" size="xl" />
      </div>
    )
  }

  const uploadBtn = (
    <button
      type="button"
      data-testid="upi-statement"
      onClick={() => {
        void speak('bank-statement')
        setView('upload')
      }}
      className={cn(ACTION_BTN, 'w-full shrink-0 bg-surface')}
    >
      <ActionLabel pic="upi-check" phrase="bank-statement" />
    </button>
  )

  if (rows.length === 0) {
    return (
      <div className="flex flex-1 flex-col gap-3">
        <AllClear topic="upi-check" testId="upi-all-clear" />
        {uploadBtn}
      </div>
    )
  }

  return (
    <div
      data-testid="upi-list"
      className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-1"
    >
      {rows.map((r) => (
        <button
          key={r.id}
          type="button"
          data-testid={`upi-row-${r.id}`}
          onClick={() => {
            setPickedId(r.id)
            setView('person')
          }}
          className="sm-press flex min-h-20 shrink-0 items-center gap-3 rounded-card bg-surface px-4 py-3 text-left"
        >
          <Pic id="upi-qr" size="sm" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-lg font-semibold text-ink">
              {r.resident_name}
            </span>
            <span className="sm-tabular text-sm font-semibold text-muted">
              {dateText(r.received_at)}
            </span>
          </span>
          <span className="sm-tabular shrink-0 text-lg font-bold text-ink">
            {formatINR(r.amount_paise)}
          </span>
        </button>
      ))}
      <div className="mt-auto">{uploadBtn}</div>
    </div>
  )
}
