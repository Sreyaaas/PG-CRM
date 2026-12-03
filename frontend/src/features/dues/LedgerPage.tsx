import { useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { DateText } from '@/components/DateText'
import { Money } from '@/components/Money'
import { StatusBadge } from '@/components/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardList } from '@/components/ui/card'
import { EmptyState, LoadingRows, Notice, PageHeader, StatTile } from '@/components/ui/misc'
import { LogPaymentSheet } from '@/features/payments/LogPaymentSheet'
import { getErrorMessage } from '@/features/residents/api'
import { cn } from '@/lib/utils'
import { useAuth } from '@/features/auth/AuthContext'
import { useToast } from '@/components/Toast'
import { useCancelLateFee, useLedgerQuery, type LateFeeDue, type LedgerEntry } from './api'

function LedgerRow({ entry }: { entry: LedgerEntry }) {
  const isPayment = entry.type === 'payment'
  const struck = entry.voided ? 'line-through text-muted' : ''
  return (
    <li
      data-testid="ledger-row"
      data-voided={entry.voided ? 'true' : 'false'}
      className="flex min-h-15 items-center gap-3 px-4 py-3 sm:px-5"
    >
      <div className="min-w-0 flex-1">
        <div className={cn('truncate text-[14.5px] font-medium text-ink', struck)}>{entry.description}</div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
          <DateText value={entry.entry_date} className={struck} />
          <span aria-hidden="true">·</span>
          <span className={cn('tabular-nums', struck)}>{entry.reference}</span>
          {entry.voided ? (
            <StatusBadge kind="payment" value="void" />
          ) : (
            <Badge tone="neutral">{isPayment ? 'Payment' : 'Invoice'}</Badge>
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end">
        <Money
          paise={entry.amount_paise}
          className={cn(
            'text-[14.5px] font-semibold',
            entry.voided ? 'text-muted line-through' : isPayment ? 'text-success-ink' : 'text-ink',
          )}
        />
        <span className="text-[12.5px] text-muted" data-testid="ledger-balance">
          Balance <Money paise={entry.balance_paise} />
        </span>
      </div>
    </li>
  )
}

/** Today's late fee on one rent bill. Billed when the tenant pays; the owner can cancel it before that. */
function LateFeeRow({ fee, canCancel }: { fee: LateFeeDue; canCancel: boolean }) {
  const cancel = useCancelLateFee()
  const { showToast } = useToast()
  return (
    <li data-testid="late-fee-row" className="flex min-h-15 items-center gap-3 px-4 py-3 sm:px-5">
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14.5px] font-medium text-ink">
          Late fee, {fee.days_late} day{fee.days_late === 1 ? '' : 's'}
        </div>
        <div className="text-[12.5px] text-muted">
          For {fee.invoice_no}. Added to the bill when they pay
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <Money paise={fee.fee_paise} className="text-[14.5px] font-semibold text-ink" />
        {canCancel && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={cancel.isPending}
            onClick={() =>
              cancel.mutate(
                { invoiceId: fee.invoice_id, reason: 'Cancelled by the owner' },
                {
                  onSuccess: () => showToast('Late fee cancelled', 'success'),
                  onError: (err) => showToast(getErrorMessage(err, 'Unable to cancel the late fee.'), 'error'),
                },
              )
            }
          >
            Cancel late fee
          </Button>
        )}
      </div>
    </li>
  )
}

export function LedgerPage() {
  const { residentId } = useParams<{ residentId: string }>()
  const { pathname } = useLocation()
  const base = pathname.startsWith('/owner') ? '/owner' : '/caretaker'
  const query = useLedgerQuery(residentId)
  const ledger = query.data
  const [logging, setLogging] = useState(false)
  const { membership } = useAuth()
  const isOwner = membership?.role === 'owner'

  return (
    <div className="flex max-w-2xl flex-col gap-5 pb-8">
      <PageHeader
        back={{ to: `${base}/residents/${residentId}`, label: 'Resident' }}
        title={ledger ? ledger.full_name : 'Payment history'}
        description="Invoices and payments, oldest first."
        actions={
          ledger && (
            <Button type="button" variant="brand" size="sm" onClick={() => setLogging(true)}>
              Log payment
            </Button>
          )
        }
      />

      {query.isError && <Notice role="alert">{getErrorMessage(query.error, 'Unable to load payment history.')}</Notice>}

      {ledger && (
        <StatTile
          label="Balance due"
          value={<Money paise={ledger.outstanding_paise} />}
          highlight={ledger.outstanding_paise > 0}
        />
      )}

      <Card className="overflow-hidden" aria-label="Ledger">
        {query.isLoading && <LoadingRows label="Loading payment history…" rows={4} />}
        {ledger && ledger.entries.length === 0 && <EmptyState>No invoices or payments yet.</EmptyState>}
        {ledger && ledger.entries.length > 0 && (
          <CardList>
            {ledger.entries.map((e) => (
              <LedgerRow key={`${e.type}-${e.id}`} entry={e} />
            ))}
            {ledger.late_fees.map((f) => (
              <LateFeeRow key={`late-${f.invoice_id}`} fee={f} canCancel={isOwner} />
            ))}
          </CardList>
        )}
      </Card>

      {ledger && logging && (
        <LogPaymentSheet
          residentId={ledger.resident_id}
          residentName={ledger.full_name}
          outstandingPaise={ledger.outstanding_paise}
          onClose={() => setLogging(false)}
        />
      )}
    </div>
  )
}
