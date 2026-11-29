import { useQuery } from '@tanstack/react-query'
import { Banknote, MessageCircle, Receipt, Smartphone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiClient } from '@/api/client'
import { Money } from '@/components/Money'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardList } from '@/components/ui/card'
import { EmptyState, ListRow, LoadingRows, Notice, PageHeader, StatTile } from '@/components/ui/misc'
import { useAuth } from '@/features/auth/AuthContext'
import { formatINR } from '@/lib/money'
import { useCashLedger } from './useCash'

const IST_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' })
const IST_LONG = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long' })
const IST_TIME = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })

const METHOD: Record<string, string> = { cash: 'Cash', upi: 'UPI', bank_transfer: 'Bank transfer' }

/** Today's payments and expenses by the signed-in caretaker (void ones left out). */
function useMyDay(orgId: string, userId: string | undefined) {
  const today = IST_DAY.format(new Date())
  const payments = useQuery({
    queryKey: ['day-close', orgId, today, 'payments'],
    enabled: Boolean(orgId && userId),
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/payments', {
        params: { query: { from: today, to: today, voided: false }, header: { 'x-org-id': orgId } },
      })
      return (data ?? []).filter((p) => p.received_by === userId)
    },
  })
  const expenses = useQuery({
    queryKey: ['day-close', orgId, today, 'expenses'],
    enabled: Boolean(orgId && userId),
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/expenses', {
        params: { query: { from: today, to: today, voided: false }, header: { 'x-org-id': orgId } },
      })
      return (data ?? []).filter((e) => e.created_by === userId)
    },
  })
  return { payments, expenses }
}

/**
 * End-of-day close for the caretaker (threat #1): what came in today, what went out of their cash, and how much
 * cash they now hold for the owner. Only the owner can record the handover, which is what lowers cash in hand.
 */
export function DayClosePage() {
  const { session, membership } = useAuth()
  const orgId = membership?.org_id ?? ''
  const me = session?.me
  const { payments, expenses } = useMyDay(orgId, me?.id)
  const ledger = useCashLedger()

  const pay = payments.data ?? []
  const exp = expenses.data ?? []
  const cash = pay.filter((p) => p.method === 'cash')
  const digital = pay.filter((p) => p.method !== 'cash')
  const sum = (xs: { amount_paise: number }[]) => xs.reduce((n, x) => n + x.amount_paise, 0)
  const cashIn = sum(cash)
  const digitalIn = sum(digital)
  const cashSpent = sum(exp.filter((e) => e.paid_from === 'caretaker_cash'))
  const inHand = ledger.data?.in_hand_paise ?? null
  const loading = payments.isLoading || expenses.isLoading || ledger.isLoading
  const failed = payments.isError || expenses.isError || ledger.isError

  const summary = [
    `Day close · ${IST_LONG.format(new Date())}`,
    me?.full_name ? `Caretaker: ${me.full_name}` : null,
    `Cash collected: ${formatINR(cashIn)} (${cash.length})`,
    `UPI / bank logged: ${formatINR(digitalIn)} (${digital.length})`,
    `Paid from my cash: ${formatINR(cashSpent)}`,
    inHand !== null ? `Cash in hand to give you: ${formatINR(inHand)}` : null,
  ]
    .filter(Boolean)
    .join('\n')

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        back={{ to: '/caretaker', label: 'Home' }}
        title="Close the day"
        description={IST_LONG.format(new Date())}
      />

      {failed && <Notice role="alert">Some of today's entries couldn't load. Pull down to try again.</Notice>}

      <Card
        aria-label="Cash to hand over"
        className="flex flex-col gap-3 border-[color-mix(in_oklab,var(--brand)_40%,var(--line))] bg-brand-soft p-4 sm:p-5"
      >
        <p className="text-[13px] font-semibold uppercase tracking-wide text-brand-ink">Hand to the owner</p>
        {inHand === null ? (
          <LoadingRows label="Loading cash in hand…" rows={1} />
        ) : (
          <Money paise={inHand} className="text-[34px] font-bold leading-none tracking-[-0.02em] text-ink" />
        )}
        <p className="text-[13.5px] text-muted">
          All the cash you hold now, from every day. It goes down only when the owner records your handover.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="brand">
            <a href={`https://wa.me/?text=${encodeURIComponent(summary)}`} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden="true" />
              Send summary on WhatsApp
            </a>
          </Button>
          <Button asChild variant="secondary">
            <Link to="/caretaker/cash">My cash ledger</Link>
          </Button>
        </div>
      </Card>

      <section aria-label="Today's totals" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <StatTile icon={<Banknote />} label="Cash collected" value={<Money paise={cashIn} />} foot={`${cash.length} payments`} />
        <StatTile
          icon={<Smartphone />}
          label="UPI / bank logged"
          value={<Money paise={digitalIn} />}
          foot="Owner verifies with the statement"
        />
        <StatTile icon={<Receipt />} label="Paid from my cash" value={<Money paise={cashSpent} />} foot={`${exp.length} expenses`} />
      </section>

      <Card className="overflow-hidden" aria-label="Today's entries">
        <CardHeader title="Today's entries" description="Everything you logged today." />
        {loading ? (
          <LoadingRows label="Loading today's entries…" />
        ) : pay.length + exp.length === 0 ? (
          <EmptyState>Nothing logged today yet.</EmptyState>
        ) : (
          <CardList>
            {pay.map((p) => (
              <li key={p.id}>
                <ListRow
                  title={p.resident_name}
                  meta={`${METHOD[p.method] ?? p.method} · ${IST_TIME.format(new Date(p.received_at))}`}
                  trailing={
                    <span className="flex items-center gap-2">
                      {p.method !== 'cash' && <Badge tone="info">Provisional</Badge>}
                      <Money paise={p.amount_paise} className="font-semibold text-success-ink" />
                    </span>
                  }
                />
              </li>
            ))}
            {exp.map((e) => (
              <li key={e.id}>
                <ListRow
                  title={e.vendor_name || e.category.replace(/_/g, ' ')}
                  meta={`Expense · ${e.paid_from === 'caretaker_cash' ? 'from my cash' : 'paid by owner'}${
                    e.bill_mode === 'no_bill' ? ' · no bill' : ''
                  }`}
                  trailing={<Money paise={-e.amount_paise} className="font-semibold text-ink" />}
                />
              </li>
            ))}
          </CardList>
        )}
      </Card>
    </div>
  )
}
