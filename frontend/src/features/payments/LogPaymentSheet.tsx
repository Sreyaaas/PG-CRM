import { useRef, useState } from 'react'
import { Check, Link2, MessageCircle } from 'lucide-react'
import { Money } from '@/components/Money'
import { QrImage } from '@/components/QrImage'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/Toast'
import { Utr, formatUtr } from '@/components/Utr'
import { Chip } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { Notice } from '@/components/ui/misc'
import { Sheet } from '@/components/ui/sheet'
import { useLedgerQuery, type ResidentLedger } from '@/features/dues/api'
import { getErrorMessage } from '@/features/residents/api'
import { formatINR } from '@/lib/money'
import { isNetworkError } from '@/offline/retryQueue'
import { retryQueue } from '@/offline/transport'
import { useLogPayment, type Payment, type PaymentMethod } from './api'

const METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank transfer' },
]
const METHOD_LABEL = Object.fromEntries(METHODS.map((m) => [m.value, m.label])) as Record<PaymentMethod, string>

const UTR_LENGTH = 12

/** Keep digits only (this also strips spaces), at most 12. */
function cleanUtr(value: string): string {
  return value.replace(/\D/g, '').slice(0, UTR_LENGTH)
}

/**
 * What is still unpaid, bill by bill: payments cover the oldest bills first (as the server does), then today's late
 * fees, which are billed when this payment is saved.
 */
function unpaidLines(ledger: ResidentLedger): { key: string; label: string; paise: number }[] {
  const entries = ledger.entries.filter((e) => !e.voided)
  let paid = entries.filter((e) => e.type === 'payment').reduce((sum, e) => sum - e.amount_paise, 0)
  const lines: { key: string; label: string; paise: number }[] = []
  for (const e of entries) {
    if (e.type !== 'invoice') continue
    const covered = Math.min(e.amount_paise, Math.max(0, paid))
    paid -= covered
    if (e.amount_paise > covered) lines.push({ key: e.id, label: e.description, paise: e.amount_paise - covered })
  }
  for (const f of ledger.late_fees) {
    lines.push({ key: `late-${f.invoice_id}`, label: `Late fee, ${f.days_late} day${f.days_late === 1 ? '' : 's'}`, paise: f.fee_paise })
  }
  return lines
}

interface Props {
  residentId: string
  residentName: string
  /** What the list showed; the sheet uses the resident's ledger, read fresh, for the amount. */
  outstandingPaise?: number
  onClose: () => void
}

/**
 * Log a payment at the desk. Every charge is fixed at check-in, so the amount is never typed: it is exactly what the
 * resident owes now (late fee included), and the server refuses anything else. Mount only while open: each open
 * gets a fresh Idempotency-Key. A retry of the same request reuses the key, so a network failure cannot double-record.
 */
export function LogPaymentSheet({ residentId, residentName, onClose }: Props) {
  const { showToast } = useToast()
  const log = useLogPayment()
  const attempt = useRef({ key: crypto.randomUUID(), signature: null as string | null })
  const inFlight = useRef(false)
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [utr, setUtr] = useState('')
  const [notes, setNotes] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [done, setDone] = useState<Payment | null>(null)
  const [queued, setQueued] = useState(false)

  const ledger = useLedgerQuery(residentId)
  const owed = ledger.data?.outstanding_paise ?? 0
  const lines = ledger.data ? unpaidLines(ledger.data) : []

  const paise = owed > 0 ? owed : null
  // UPI: the tenant scans the building's QR below, so the 12-digit UTR is optional (the bank statement fills it in
  // later). A bank transfer still needs it, since nothing else ties the money to this payment.
  const needsUtr = method !== 'cash'
  const utrRequired = method === 'bank_transfer'
  const utrReady = !needsUtr || utr.length === UTR_LENGTH || (!utrRequired && utr.length === 0)
  const payTo = ledger.data?.pay_to ?? null
  const canSubmit = paise !== null && utrReady && !log.isPending

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (paise === null || !utrReady || inFlight.current) return
    if (notes.trim().length > 500) {
      setFormError('Notes can be at most 500 characters.')
      return
    }
    setFormError(null)
    const vars = {
      residentId,
      amountPaise: paise,
      method,
      utr: needsUtr && utr ? utr : null,
      invoiceId: null,
      notes,
    }
    // The same request again (a retry) keeps its key; an edited request is a new one and gets a new key.
    const signature = JSON.stringify(vars)
    if (attempt.current.signature !== null && attempt.current.signature !== signature) {
      attempt.current.key = crypto.randomUUID()
    }
    attempt.current.signature = signature
    inFlight.current = true
    try {
      setDone(await log.mutateAsync({ ...vars, idempotencyKey: attempt.current.key }))
    } catch (caught) {
      let err: unknown = caught
      if (isNetworkError(err)) {
        // No signal at the desk: keep the payment on this phone and send it (same key) when back online.
        const notesTrim = notes.trim()
        try {
          const result = await retryQueue.submit({
            kind: 'payment',
            label: `${METHOD_LABEL[method]} ${formatINR(paise)} from ${residentName}`,
            idempotencyKey: attempt.current.key,
            body: {
              resident_id: residentId,
              amount_paise: paise,
              method,
              utr_number: needsUtr && utr ? utr : null,
              invoice_id: null,
              notes: notesTrim ? notesTrim : null,
            },
          })
          if (result.status === 'sent') setDone(result.data as Payment)
          else setQueued(true)
          return
        } catch (queueErr) {
          err = queueErr
        }
      }
      const message = getErrorMessage(err, 'Unable to log the payment. Please try again.')
      setFormError(message)
      showToast(message, 'error')
    } finally {
      inFlight.current = false
    }
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      showToast('Receipt link copied', 'success')
    } catch {
      showToast('Unable to copy the link.', 'error')
    }
  }

  if (queued) {
    return (
      <Sheet
        open
        onClose={onClose}
        title="Saved on this phone"
        description={residentName}
        footer={
          <Button type="button" variant="secondary" size="lg" onClick={onClose}>
            Done
          </Button>
        }
      >
        <div className="flex flex-col gap-3 py-1">
          <Money paise={paise ?? 0} className="text-[22px] font-semibold text-ink" />
          <Notice tone="warning">
            No connection. This payment will be sent automatically when the phone is back online. Don't log it again.
          </Notice>
          <p className="text-[13.5px] text-muted">You can see it under Pending sync until then.</p>
        </div>
      </Sheet>
    )
  }

  if (done) {
    return (
      <Sheet
        open
        onClose={onClose}
        title="Payment logged"
        description={residentName}
        footer={
          <Button type="button" variant="secondary" size="lg" onClick={onClose}>
            Done
          </Button>
        }
      >
        <div className="flex flex-col gap-4 py-1">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-10 items-center justify-center rounded-full bg-success-soft text-success-ink">
              <Check className="size-5" aria-hidden="true" />
            </span>
            <div className="flex flex-col items-start gap-1">
              <Money paise={done.amount_paise} className="text-[22px] font-semibold text-ink" />
              <StatusBadge kind="payment" value={done.status} />
            </div>
          </div>
          {done.utr_number && (
            <p className="text-[13.5px] text-muted">
              UTR <Utr value={done.utr_number} className="text-ink" />
            </p>
          )}
          <div className="flex flex-col gap-2">
            <Button asChild variant="brand" size="lg" block>
              <a href={done.whatsapp_url} target="_blank" rel="noopener noreferrer">
                <MessageCircle aria-hidden="true" />
                Share receipt on WhatsApp
              </a>
            </Button>
            <Button type="button" variant="secondary" size="lg" block onClick={() => void copyLink(done.receipt_url)}>
              <Link2 aria-hidden="true" />
              Copy receipt link
            </Button>
          </div>
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Log payment"
      description={residentName}
      footer={
        <Button type="submit" form="log-payment-form" variant="brand" size="lg" disabled={!canSubmit}>
          {log.isPending ? 'Logging…' : 'Log payment'}
        </Button>
      }
    >
      <form id="log-payment-form" onSubmit={(e) => void submit(e)} className="flex flex-col gap-4 py-1" noValidate>
        {formError && <Notice role="alert">{formError}</Notice>}

        {/* Every charge was fixed at check-in: the amount is what they owe, never typed. */}
        <div data-testid="pay-owed" className="flex flex-col gap-2 rounded-card border border-line bg-surface-2 p-3">
          {ledger.isLoading ? (
            <p className="text-[13.5px] text-muted">Loading what they owe…</p>
          ) : owed <= 0 ? (
            <p className="text-[13.5px] text-muted">Nothing is owed right now.</p>
          ) : (
            <>
              <ul className="flex flex-col gap-1 text-[13.5px]">
                {lines.map((l) => (
                  <li key={l.key} className="flex items-baseline justify-between gap-3">
                    <span className="text-muted">{l.label}</span>
                    <Money paise={l.paise} className="text-ink" />
                  </li>
                ))}
              </ul>
              <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2">
                <span className="text-[13.5px] font-medium text-ink">Amount</span>
                <Money paise={owed} className="text-[22px] font-semibold text-ink" />
              </div>
            </>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <span id="pay-method-label" className="text-[13.5px] font-medium text-ink">
            Method
          </span>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby="pay-method-label">
            {METHODS.map((m) => (
              <Chip key={m.value} pressed={method === m.value} onClick={() => setMethod(m.value)}>
                {m.label}
              </Chip>
            ))}
          </div>
        </div>

        {method === 'upi' &&
          (payTo?.upi_uri ? (
            <div data-testid="pay-qr" className="flex flex-col items-center gap-2 rounded-card border border-line p-3">
              <QrImage text={payTo.upi_uri} alt="UPI QR for what they owe" className="w-48" />
              <p className="text-center text-[13px] text-muted">
                Ask the tenant to scan this with their UPI app
                {payTo.upi_id && (
                  <>
                    {' · '}
                    <span className="font-medium text-ink">{payTo.upi_id}</span>
                  </>
                )}
              </p>
            </div>
          ) : (
            owed > 0 && (
              <Notice tone="warning" data-testid="pay-no-upi">
                This building has no UPI QR yet. The owner can add it in Settings.
              </Notice>
            )
          ))}

        {needsUtr && (
          <Field
            id="pay-utr"
            label={utrRequired ? 'UTR' : 'UTR (optional)'}
            hint={
              <>
                <span className="tabular-nums" data-testid="utr-counter">
                  {utr.length}/{UTR_LENGTH}
                </span>
                {" · From the payer's UPI app → transaction details → UPI Ref No / UTR"}
              </>
            }
          >
            <Input
              id="pay-utr"
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="done"
              className="font-mono tabular-nums"
              placeholder="1234 5678 9012"
              value={formatUtr(utr)}
              onChange={(e) => setUtr(cleanUtr(e.target.value))}
            />
          </Field>
        )}

        <Field id="pay-notes" label="Notes (optional)">
          <Textarea id="pay-notes" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </form>
    </Sheet>
  )
}
