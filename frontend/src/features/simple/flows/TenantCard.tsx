import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import { useCancelLateFee, useDuesQuery, useLedgerQuery } from '@/features/dues/api'
import { getErrorMessage, getTodayIST, useResidentQuery } from '@/features/residents/api'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'
import { BigAmount } from '../parts/BigAmount'
import { CancelCountdown } from '../parts/CancelCountdown'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { ResultScreen } from '../parts/ResultScreen'
import { MonthsBadge } from '../parts/MonthsBadge'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { PRACTICE_DUES, PRACTICE_TENANTS } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText, type Lang, type PhraseKey } from '../voice/phrases'
import { StayActions, type StayForActions } from './StayActions'
import { TenantDetails } from './TenantDetails'

interface CardData {
  fullName: string
  phone: string | null
  selfieUrl: string | null
  roomLabel: string | null
  bedLabel: string | null
  onNoticeUntil: string | null
  outstandingPaise: number
  whatsappUrl: string | null
  /** The open stay, for leaving / not leaving / moved out. */
  stay: StayForActions | null
  /** A past stay whose deposit is not returned yet (owner: Return deposit). */
  unsettledStayId: string | null
  /** Today's late fees, added to the bill when they pay; the owner can cancel one. */
  lateFees: { invoice_id: string; days_late: number; fee_paise: number }[]
  entries: {
    id: string
    entry_date: string
    type: 'invoice' | 'payment'
    reference: string
    amount_paise: number
  }[]
}

function daysBetween(fromISO: string, toISO: string): number {
  return Math.round((Date.parse(toISO) - Date.parse(fromISO)) / 86_400_000)
}

/** Payments show how they came in: cash, or UPI / bank. Bills show as money due. */
function entryPic(e: CardData['entries'][number]): PicId {
  if (e.type === 'invoice') return 'money-due'
  return e.reference.startsWith('cash') ? 'cash' : 'upi-qr'
}

/**
 * One tenant: photo, room and bed, what they owe (and for how many months) or that all is paid, and when they leave
 * if on notice. Call or WhatsApp them; the caretaker collects from here. History lists their bills and payments as
 * pictures with the date in the chosen language.
 */
export function TenantCard() {
  const { residentId = '' } = useParams()
  // A fresh card per tenant, so an open history or leaving screen never carries over to the next person.
  return <TenantCardFor key={residentId} residentId={residentId} />
}

function TenantCardFor({ residentId }: { residentId: string }) {
  const navigate = useNavigate()
  const { membership } = useAuth()
  const { isPractice, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const isCaretaker = membership?.role !== 'owner'
  const [showHistory, setShowHistory] = useState(false)
  const [showLeave, setShowLeave] = useState(false)
  const [showDetails, setShowDetails] = useState(false)
  const [feeStep, setFeeStep] = useState<'confirm' | 'countdown' | 'result' | null>(null)
  const [feeResult, setFeeResult] = useState<{ ok: boolean; error?: string | null }>({ ok: false })
  const cancelLateFee = useCancelLateFee()

  const residentQuery = useResidentQuery(isPractice ? undefined : residentId)
  const ledgerQuery = useLedgerQuery(isPractice ? undefined : residentId)
  const duesQuery = useDuesQuery(null)
  const dues = isPractice
    ? PRACTICE_DUES
    : Array.isArray(duesQuery.data)
      ? duesQuery.data
      : []
  const months =
    dues.find((d) => d.resident_id === residentId)?.unpaid_months ?? 0

  let card: CardData | null = null
  if (isPractice) {
    const t = PRACTICE_TENANTS[residentId]
    if (t) {
      card = {
        fullName: t.full_name,
        phone: t.phone,
        selfieUrl: null,
        roomLabel: t.room_label,
        bedLabel: t.bed_label,
        onNoticeUntil: t.on_notice_until,
        outstandingPaise: t.outstanding_paise,
        whatsappUrl: t.whatsapp_url,
        stay: t.stay,
        unsettledStayId: null,
        lateFees: t.late_fees,
        entries: t.entries,
      }
    }
  } else if (residentQuery.data) {
    const r = residentQuery.data
    const stay = r.current_stay
    const ledger = ledgerQuery.data
    card = {
      fullName: r.full_name,
      phone: r.phone,
      selfieUrl: r.selfie_url,
      roomLabel: stay?.room_label ?? null,
      bedLabel: stay?.bed_label ?? null,
      onNoticeUntil:
        stay?.status === 'on_notice'
          ? (stay.expected_vacate_date ?? null)
          : null,
      outstandingPaise: ledger?.outstanding_paise ?? 0,
      whatsappUrl: ledger?.whatsapp_url ?? null,
      stay: stay
        ? {
            id: stay.id,
            status: stay.status,
            stay_type: stay.stay_type,
            property_id: stay.property_id,
          }
        : null,
      unsettledStayId: !stay && r.past_stays[0] && !r.past_stays[0].settled ? r.past_stays[0].id : null,
      lateFees: ledger?.late_fees ?? [],
      entries: (ledger?.entries ?? []).filter((e) => !e.voided),
    }
  }

  if (!card) {
    return (
      <div
        data-testid="tenant-loading"
        className="flex flex-1 items-center justify-center"
      >
        <Pic id="tenant" size="xl" />
      </div>
    )
  }

  const dateText = (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString(`${lang}-IN`, {
      day: 'numeric',
      month: 'short',
    })

  const fee = card.lateFees[0] ?? null
  const cancelFee = async () => {
    if (!fee) return
    if (!isPractice) {
      try {
        await cancelLateFee.mutateAsync({ invoiceId: fee.invoice_id, reason: 'Cancelled by the owner' })
        setFeeResult({ ok: true })
      } catch (err) {
        setFeeResult({ ok: false, error: getErrorMessage(err, 'Could not save') })
      }
    } else setFeeResult({ ok: true })
    setFeeStep('result')
  }
  if (feeStep === 'result') {
    return <ResultScreen ok={feeResult.ok} errorMessage={feeResult.error} onHome={() => setFeeStep(null)} />
  }
  if (feeStep === 'countdown') {
    return <CancelCountdown seconds={5} onSend={() => void cancelFee()} onCancel={() => setFeeStep('confirm')} />
  }
  if (feeStep === 'confirm' && fee) {
    return (
      <div data-testid="late-fee-confirm" className="flex flex-1 flex-col items-center justify-center gap-6">
        <Pic id="late-fee" size="xl" />
        <span className="text-xl font-semibold text-ink">{card.fullName}</span>
        <BigAmount paise={fee.fee_paise} tone="danger" />
        <HoldToConfirm
          testId="late-fee-cancel-confirm"
          pic="cancel"
          tone="reject"
          label="no-late-fee"
          ariaLabel="Hold: no late fee"
          onConfirm={() => setFeeStep('countdown')}
        />
        <button type="button" onClick={() => setFeeStep(null)} className={PAGER_BTN}>
          <ActionLabel pic="back" phrase="back" />
        </button>
      </div>
    )
  }

  if (showLeave && card.stay) {
    return (
      <StayActions
        residentId={residentId}
        stay={card.stay}
        owesPaise={card.outstandingPaise}
        isOwner={!isCaretaker}
        onBack={() => setShowLeave(false)}
      />
    )
  }

  if (showDetails) {
    return (
      <TenantDetails
        residentId={residentId}
        isOwner={!isCaretaker}
        onBack={() => setShowDetails(false)}
      />
    )
  }

  if (showHistory) {
    const rows = [...card.entries].reverse().slice(0, 15)
    return (
      <div
        data-testid="tenant-history"
        className="-mx-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-1 py-1"
      >
        <span className="shrink-0 text-center text-xl font-semibold text-ink">
          {card.fullName}
        </span>
        {rows.map((e) => (
          <div
            key={e.id}
            data-testid={`tenant-entry-${e.id}`}
            className="flex min-h-14 shrink-0 items-center gap-3 rounded-card bg-surface px-3 py-2"
          >
            <Pic id={entryPic(e)} size="sm" />
            <span className="sm-tabular min-w-0 flex-1 text-base font-semibold text-muted">
              {dateText(e.entry_date)}
            </span>
            <span
              className={cn(
                'sm-tabular shrink-0 text-lg font-bold',
                e.type === 'payment' ? 'text-[var(--sm-ok)]' : 'text-ink',
              )}
            >
              {e.type === 'payment' ? '+' : ''}
              {formatINR(Math.abs(e.amount_paise))}
            </span>
          </div>
        ))}
        <button
          type="button"
          data-testid="tenant-history-back"
          onClick={() => setShowHistory(false)}
          className={cn(PAGER_BTN, 'mt-auto shrink-0 self-start')}
        >
          <ActionLabel pic="back" phrase="back" />
        </button>
      </div>
    )
  }

  const today = getTodayIST()
  const daysLeft = card.onNoticeUntil
    ? Math.max(0, daysBetween(today, card.onNoticeUntil))
    : null
  const owes = card.outstandingPaise > 0

  return (
    <div
      data-testid="tenant-card"
      className="-mx-1 flex min-h-0 flex-1 flex-col items-center justify-between gap-3 overflow-y-auto px-1 py-1"
    >
      <div className="flex flex-col items-center gap-2">
        {card.selfieUrl ? (
          <img
            src={card.selfieUrl}
            alt=""
            data-testid="tenant-selfie"
            className="size-24 rounded-full object-cover ring-4 ring-[var(--sm-plate)]"
          />
        ) : (
          <Pic id="tenant" size="xl" />
        )}
        <span
          data-testid="tenant-name"
          className="text-center text-xl font-semibold text-ink"
        >
          {card.fullName}
        </span>
        <div className="flex items-center gap-2">
          {card.roomLabel && (
            <span className="sm-room-number">{card.roomLabel}</span>
          )}
          {card.bedLabel && (
            <span className="flex items-center gap-1 text-lg font-semibold text-muted">
              <Pic id="bed-occupied" size="sm" />
              {card.bedLabel}
            </span>
          )}
          {daysLeft !== null && (
            <span
              data-testid="tenant-leaving"
              className="flex items-center gap-1 text-[var(--sm-bed-leaving)]"
            >
              <Pic id="bed-leaving" size="sm" />
              <span className="sm-tabular text-xl font-bold">{daysLeft}</span>
            </span>
          )}
        </div>
      </div>

      <div
        data-testid="tenant-money"
        className="flex flex-col items-center gap-2"
      >
        {owes ? (
          <>
            <BigAmount paise={card.outstandingPaise} tone="danger" />
            <MonthsBadge months={months} testId="tenant-months" />
            {fee && (
              <span data-testid="tenant-late-fee" className="flex items-center gap-2 text-[var(--sm-money-due)]">
                <Pic id="late-fee" size="sm" />
                <span className="text-base font-semibold">{getPhraseText('late-fee', lang)}</span>
                <span className="sm-tabular text-lg font-bold">{formatINR(fee.fee_paise)}</span>
                {!isCaretaker && (
                  <button
                    type="button"
                    data-testid="tenant-late-fee-cancel"
                    aria-label="Cancel late fee"
                    onClick={() => setFeeStep('confirm')}
                    className="sm-press ml-1 flex size-11 items-center justify-center rounded-full bg-surface"
                  >
                    <Pic id="cancel" size="sm" variant="bare" className="!size-6" />
                  </button>
                )}
              </span>
            )}
          </>
        ) : (
          <span className="flex items-center gap-2 text-[var(--sm-ok)]">
            <Pic id="ok" size="md" />
            <span className="text-xl font-bold">
              {getPhraseText('all-paid', lang)}
            </span>
          </span>
        )}
      </div>

      <div className="flex w-full flex-col gap-3">
        {isCaretaker && owes && (
          <button
            type="button"
            data-testid="tenant-collect"
            onClick={() =>
              navigate(`/caretaker/s/collect?resident=${residentId}`)
            }
            className={cn(
              ACTION_BTN,
              'w-full !border-transparent bg-[var(--sm-ok)]',
            )}
          >
            <ActionLabel pic="collect-rent" phrase="collect" tone="white" />
          </button>
        )}
        <div className="flex w-full items-center gap-3">
          {card.whatsappUrl && (
            <a
              href={card.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="tenant-whatsapp"
              aria-label="Send WhatsApp reminder"
              className={cn(
                ACTION_BTN,
                'flex-1 !border-transparent bg-[var(--sm-whatsapp)] px-3',
              )}
            >
              <ActionLabel pic="whatsapp" phrase="whatsapp" tone="white" />
            </a>
          )}
          {card.phone && (
            <a
              href={`tel:${card.phone}`}
              data-testid="tenant-call"
              aria-label="Call tenant"
              className={cn(ACTION_BTN, 'flex-1 bg-surface px-3')}
            >
              <ActionLabel pic="call" phrase="call" tone="own" />
            </a>
          )}
        </div>
        {!isCaretaker && card.unsettledStayId && (
          <button
            type="button"
            data-testid="tenant-deposit-return"
            onClick={() => navigate(`/owner/s/deposit/${card.unsettledStayId}?resident=${residentId}`)}
            className={cn(ACTION_BTN, 'w-full bg-surface')}
          >
            <ActionLabel pic="cash-handover" phrase="deposit-return" />
          </button>
        )}
        {/* Leaving, history and details side by side: a picture over a short word, so long words never wrap the row. */}
        <div className="flex items-stretch gap-2">
          {card.stay && card.stay.status !== 'reserved' && (
            <SmallAction testId="tenant-leave-btn" pic="bed-leaving" phrase="bed-leaving" lang={lang} onClick={() => setShowLeave(true)} />
          )}
          {card.entries.length > 0 && (
            <SmallAction testId="tenant-history-btn" pic="history" phrase="history" lang={lang} onClick={() => setShowHistory(true)} />
          )}
          <SmallAction testId="tenant-details-btn" pic="details" phrase="details" lang={lang} onClick={() => setShowDetails(true)} />
        </div>
      </div>
    </div>
  )
}

function SmallAction({
  testId,
  pic,
  phrase,
  lang,
  onClick,
}: {
  testId: string
  pic: PicId
  phrase: PhraseKey
  lang: Lang
  onClick: () => void
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className="sm-press flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-card bg-surface px-1 py-1"
    >
      <Pic id={pic} size="sm" variant="bare" className="!size-7" />
      <span className="w-full break-words text-center text-[13px] font-semibold leading-tight text-ink">
        {getPhraseText(phrase, lang)}
      </span>
    </button>
  )
}
