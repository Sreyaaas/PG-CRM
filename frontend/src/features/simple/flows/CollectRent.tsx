import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { QrImage } from '@/components/QrImage'
import { useDuesQuery, type DueRow } from '@/features/dues/api'
import { useLogPayment } from '@/features/payments/api'
import { getErrorMessage } from '@/features/residents/api'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { AllClear } from '../parts/AllClear'
import { BigAmount } from '../parts/BigAmount'
import { CancelCountdown } from '../parts/CancelCountdown'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { MonthsBadge } from '../parts/MonthsBadge'
import { ResultScreen } from '../parts/ResultScreen'
import { Pic } from '../pics/Pic'
import { PRACTICE_DUES } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText } from '../voice/phrases'
import { sayAmount, speak } from '../voice/speak'

type Step = 'pick' | 'how' | 'cash' | 'upi' | 'countdown' | 'result'

/**
 * The caretaker collects rent from someone standing in front of them. Every charge was fixed when the tenant was
 * checked in, so nothing is typed: pick the person, see what they owe (late fee included), choose cash or UPI, hold
 * to save. The server refuses any other amount.
 *
 * UPI: this phone shows the building's own UPI QR with the amount filled in, and the tenant scans it. Once the money
 * comes (the Soundbox speaks, or the tenant shows their screen) the caretaker holds "paid". Nobody types the 12-digit
 * reference: the payment waits as "provisional" until the owner's bank statement matches it by amount and time.
 * A building without a UPI QR offers cash only, and tells the caretaker the owner must add it.
 */
export function CollectRent() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { prefs, isPractice } = useSimpleMode()
  const lang = prefs.lang ?? 'en'

  const duesQuery = useDuesQuery(null)
  const dues: DueRow[] = useMemo(
    () => (isPractice ? PRACTICE_DUES : Array.isArray(duesQuery.data) ? duesQuery.data : []),
    [isPractice, duesQuery.data],
  )
  const logPayment = useLogPayment()

  const [pickedId, setPickedId] = useState<string | null>(params.get('resident'))
  const [step, setStep] = useState<Step>(params.get('resident') ? 'how' : 'pick')
  const [method, setMethod] = useState<'cash' | 'upi'>('cash')
  const [result, setResult] = useState<{ ok: boolean; error?: string | null; whatsappUrl?: string | null }>({
    ok: false,
  })
  const idempotencyKeyRef = useRef<string>(crypto.randomUUID())

  const person = dues.find((d) => d.resident_id === pickedId) ?? null
  const amount = person?.outstanding_paise ?? 0
  const upiUri = person?.pay_to.upi_uri ?? null

  useEffect(() => {
    if (step === 'how' && person) void sayAmount(person.outstanding_paise)
    if (step === 'upi') void speak('scan-to-pay')
  }, [step, person])

  const sendPayment = async () => {
    if (!person || amount <= 0) return
    if (isPractice) {
      setResult({ ok: true, whatsappUrl: 'https://wa.me/919000000001' })
      setStep('result')
      return
    }
    try {
      const payment = await logPayment.mutateAsync({
        residentId: person.resident_id,
        amountPaise: amount,
        method,
        utr: null,
        invoiceId: null,
        notes: '',
        idempotencyKey: idempotencyKeyRef.current,
      })
      setResult({ ok: true, whatsappUrl: payment.whatsapp_url ?? null })
    } catch (err) {
      setResult({ ok: false, error: getErrorMessage(err, 'Could not save') })
    }
    setStep('result')
  }

  if (!isPractice && duesQuery.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="collect-rent" size="xl" />
      </div>
    )
  }

  if (step === 'result') {
    return (
      <ResultScreen
        ok={result.ok}
        errorMessage={result.error}
        whatsappUrl={result.whatsappUrl}
        onHome={() => navigate('/caretaker')}
      />
    )
  }

  if (step === 'countdown') {
    return <CancelCountdown seconds={5} onSend={() => void sendPayment()} onCancel={() => setStep('how')} />
  }

  // Who is paying: everyone who owes, most overdue first, each with their name, bed and the fixed amount.
  if (step === 'pick' || !person) {
    if (dues.length === 0) return <AllClear topic="collect-rent" testId="collect-nobody-owes" />
    return (
      <div data-testid="collect-pick" className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-1">
        {dues.map((d) => (
          <button
            key={d.resident_id}
            type="button"
            data-testid={`collect-person-${d.resident_id}`}
            onClick={() => {
              setPickedId(d.resident_id)
              setStep('how')
            }}
            className="sm-press flex min-h-20 shrink-0 items-center gap-3 rounded-card bg-surface px-4 py-3 text-left"
          >
            {d.bed_label && <span className="sm-room-number shrink-0">{d.bed_label}</span>}
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="truncate text-lg font-semibold text-ink">{d.full_name}</span>
              <MonthsBadge months={d.unpaid_months} />
            </span>
            <span
              className={cn(
                'sm-tabular shrink-0 text-lg font-bold',
                d.days_overdue > 0 ? 'text-[var(--sm-money-due)]' : 'text-ink',
              )}
            >
              {formatINR(d.outstanding_paise)}
            </span>
          </button>
        ))}
      </div>
    )
  }

  const header = (
    <div className="flex flex-col items-center gap-2">
      {person.bed_label && <span className="sm-room-number">{person.bed_label}</span>}
      <span data-testid="collect-name" className="text-center text-xl font-semibold text-ink">
        {person.full_name}
      </span>
    </div>
  )

  if (step === 'how') {
    return (
      <div data-testid="collect-how-step" className="flex flex-1 flex-col items-center justify-center gap-5">
        {header}
        <div className="flex flex-col items-center gap-1">
          <BigAmount paise={amount} tone="ok" interactive={false} />
          {person.late_fee_paise > 0 && (
            <span data-testid="collect-late-fee" className="flex items-center gap-2 text-[var(--sm-money-due)]">
              <Pic id="late-fee" size="sm" />
              <span className="text-base font-semibold">
                {getPhraseText('late-fee', lang)} {formatINR(person.late_fee_paise)}
              </span>
            </span>
          )}
        </div>
        <div className="grid w-full grid-cols-2 gap-4">
          <button
            type="button"
            data-testid="collect-method-cash"
            onClick={() => {
              setMethod('cash')
              void speak('cash')
              setStep('cash')
            }}
            className="sm-press flex min-h-[140px] flex-col items-center justify-center gap-2 rounded-card bg-surface p-4"
          >
            <Pic id="cash" size="lg" />
            <span className="text-[15px] font-bold text-ink">{getPhraseText('cash', lang)}</span>
          </button>
          {upiUri ? (
            <button
              type="button"
              data-testid="collect-method-upi"
              onClick={() => {
                setMethod('upi')
                setStep('upi')
              }}
              className="sm-press flex min-h-[140px] flex-col items-center justify-center gap-2 rounded-card bg-surface p-4"
            >
              <Pic id="upi-qr" size="lg" />
              <span className="text-[15px] font-bold text-ink">{getPhraseText('upi-qr', lang)}</span>
            </button>
          ) : (
            <div
              data-testid="collect-no-upi"
              className="flex min-h-[140px] flex-col items-center justify-center gap-2 rounded-card border border-dashed border-line p-3 text-center"
            >
              <span className="flex items-center gap-1 opacity-60">
                <Pic id="upi-qr" size="md" />
                <Pic id="owner" size="sm" />
              </span>
              <span className="text-[13px] font-semibold text-muted">{getPhraseText('owner-add-upi', lang)}</span>
            </div>
          )}
        </div>
      </div>
    )
  }

  if (step === 'upi' && upiUri) {
    // The building's QR, asking for exactly what they owe. The UPI ID is there for a tenant who types it instead.
    return (
      <div data-testid="collect-qr-step" className="flex flex-1 flex-col items-center justify-between gap-2">
        <BigAmount paise={amount} tone="ok" interactive={false} />
        <QrImage
          text={upiUri}
          alt={getPhraseText('scan-to-pay', lang)}
          testId="collect-qr"
          className="w-full max-w-[min(15rem,34dvh)]"
        />
        <div className="flex flex-col items-center gap-0.5 text-center">
          <span className="text-sm font-semibold text-muted">{getPhraseText('scan-to-pay', lang)}</span>
          {person.pay_to.upi_id && (
            <span data-testid="collect-upi-id" className="sm-tabular text-base font-bold text-ink">
              {person.pay_to.upi_id}
            </span>
          )}
          {person.pay_to.payee_name && (
            <span className="text-xs text-muted">{person.pay_to.payee_name}</span>
          )}
        </div>
        <HoldToConfirm testId="collect-qr-confirm" onConfirm={() => setStep('countdown')} />
      </div>
    )
  }

  return (
    <div data-testid="collect-confirm-step" className="flex flex-1 flex-col items-center justify-center gap-6">
      {header}
      <Pic id="cash" size="xl" />
      <span data-testid="collect-paid-label" className="sm-tabular text-center text-2xl font-bold text-ink">
        {getPhraseText('paid-amount', lang, { amount: formatINR(amount) })}
      </span>
      <HoldToConfirm testId="collect-cash-confirm" onConfirm={() => setStep('countdown')} />
    </div>
  )
}
