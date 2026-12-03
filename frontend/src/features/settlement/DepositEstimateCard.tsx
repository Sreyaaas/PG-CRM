import { useState, type FormEvent, type ReactNode } from 'react'
import { MessageCircle } from 'lucide-react'
import { Money } from '@/components/Money'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { Input, MoneyInput } from '@/components/ui/input'
import { LoadingRows, Notice } from '@/components/ui/misc'
import { getErrorMessage } from '@/features/residents/api'
import { parseRupeesToPaise } from '@/lib/money'
import { useDepositEstimateQuery, type DamageEstimate } from './api'

const NO_DAMAGE: DamageEstimate = { paise: 0, note: '' }
const MAX_DAMAGE_PAISE = 10_000_000

function Row({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className={strong ? 'text-[14.5px] font-semibold text-ink' : 'text-[14px] text-muted'}>{label}</dt>
      <dd
        className={
          strong
            ? 'shrink-0 text-[17px] font-semibold text-ink tabular-nums'
            : 'shrink-0 text-[14.5px] font-medium text-ink tabular-nums'
        }
      >
        {value}
      </dd>
    </div>
  )
}

function Minus({ paise }: { paise: number }) {
  return (
    <>
      − <Money paise={paise} />
    </>
  )
}

/**
 * Shown while a stay is on notice: what the resident should get back from the deposit, with an optional damage
 * estimate, and a button that opens WhatsApp with the estimate written out for the resident.
 */
export function DepositEstimateCard({ stayId }: { stayId: string }) {
  const [damage, setDamage] = useState<DamageEstimate>(NO_DAMAGE)
  const [amountDraft, setAmountDraft] = useState('')
  const [noteDraft, setNoteDraft] = useState('')
  const [damageError, setDamageError] = useState<string | null>(null)
  const estimate = useDepositEstimateQuery(stayId, damage)
  const data = estimate.data

  function applyDamage(event: FormEvent) {
    event.preventDefault()
    let paise = 0
    if (amountDraft.trim()) {
      try {
        paise = parseRupeesToPaise(amountDraft)
      } catch {
        setDamageError('Enter a valid amount.')
        return
      }
    }
    if (paise < 0 || paise > MAX_DAMAGE_PAISE) {
      setDamageError('Enter an amount up to ₹1,00,000.')
      return
    }
    setDamageError(null)
    setDamage({ paise, note: paise > 0 ? noteDraft.trim().slice(0, 80) : '' })
  }

  const owes = data ? data.estimated_refund_paise < 0 : false

  return (
    <Card aria-label="Deposit return estimate">
      <CardHeader title="Deposit return estimate" description="If they leave on the last day" />
      <CardBody className="flex flex-col gap-4">
        {estimate.isLoading && <LoadingRows label="Working out the estimate" rows={3} />}
        {estimate.isError && (
          <Notice role="alert">{getErrorMessage(estimate.error, 'Unable to work out the estimate.')}</Notice>
        )}
        {data && (
          <>
            <dl className="divide-y divide-line">
              <Row label="Deposit paid" value={<Money paise={data.deposit_held_paise} />} />
              <Row label="Exit deduction (agreed on Day 1)" value={<Minus paise={data.exit_deduction_paise} />} />
              {data.pending_dues_paise > 0 && (
                <Row label="Rent not paid yet" value={<Minus paise={data.pending_dues_paise} />} />
              )}
              {data.rent_to_come_paise > 0 && (
                <Row label="Rent still to come" value={<Minus paise={data.rent_to_come_paise} />} />
              )}
              {data.damage_paise > 0 && (
                <Row
                  label={damage.note ? `Damage (${damage.note})` : 'Damage'}
                  value={<Minus paise={data.damage_paise} />}
                />
              )}
              <Row
                strong
                label={owes ? 'They will still owe' : 'They get back'}
                value={<Money paise={Math.abs(data.estimated_refund_paise)} />}
              />
            </dl>
            <p className="text-[13px] text-muted">
              If all rent is paid, they get back{' '}
              <span className="font-semibold text-ink tabular-nums">
                <Money paise={Math.max(0, data.refund_if_rent_paid_paise)} />
              </span>
              . The final amount is settled after move-out and the room check.
            </p>
          </>
        )}

        <form className="grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end" onSubmit={applyDamage}>
          <Field id="estimate-damage" label="Damage (optional)" error={damageError ?? undefined}>
            <MoneyInput
              id="estimate-damage"
              value={amountDraft}
              aria-invalid={damageError ? true : undefined}
              onChange={(e) => setAmountDraft(e.target.value)}
            />
          </Field>
          <Field id="estimate-damage-note" label="What is damaged">
            <Input
              id="estimate-damage-note"
              value={noteDraft}
              maxLength={80}
              placeholder="e.g. Broken chair"
              onChange={(e) => setNoteDraft(e.target.value)}
            />
          </Field>
          <Button type="submit" variant="secondary" disabled={estimate.isFetching}>
            Update estimate
          </Button>
        </form>

        {data?.estimate_whatsapp_url && (
          <Button asChild variant="brand">
            <a href={data.estimate_whatsapp_url} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden="true" />
              Send estimate on WhatsApp
            </a>
          </Button>
        )}
      </CardBody>
    </Card>
  )
}
