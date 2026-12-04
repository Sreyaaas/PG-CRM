import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Users } from 'lucide-react'
import { formatINR } from '@/lib/money'
import { usePendingApprovalsCount } from '@/features/approvals/useDiscountRequests'
import { useAuth } from '@/features/auth/AuthContext'
import { isHomeReport, useHomeQuery } from '@/features/home/api'
import { useExpensesQuery } from '@/features/expenses/api'
import { useUnverifiedPayments } from '@/features/reconciliation/api'
import { BigTile } from './parts/BigTile'
import { Pic } from './pics/Pic'
import type { PicId } from './pics/pictures'
import {
  PRACTICE_APPROVALS,
  PRACTICE_FLAGGED_EXPENSES,
  PRACTICE_HOME,
  PRACTICE_UNVERIFIED,
} from './practice/practiceData'
import { useSimpleMode } from './simpleMode'
import { getPhraseText } from './voice/phrases'
import { speak, type PhraseKey } from './voice/speak'
import { cn } from '@/lib/utils'
import { ActionLabel } from './parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from './parts/actionButton'
import { WaitingStrip, type WaitingItem } from './WaitingStrip'

interface HomeTileDef {
  id: string
  pic: PicId
  phraseKey: PhraseKey
  to: string
  count?: number
  badgeTone?: 'red' | 'green' | 'orange' | 'booked' | 'blue'
}

const DAILY_SPOKEN_KEY = 'pgcrm_simple_daily_summary'

export function SimpleHome() {
  const { membership } = useAuth()
  const { prefs, isPractice } = useSimpleMode()
  const navigate = useNavigate()
  const [page, setPage] = useState(0)

  const role = membership?.role ?? 'caretaker'
  const lang = prefs.lang ?? 'en'
  const base = role === 'owner' ? '/owner' : '/caretaker'

  const homeQuery = useHomeQuery()
  const approvalsCountLive = usePendingApprovalsCount()
  // The owner's checks: no-bill spends to approve (they share the approvals screen) and UPI no statement showed.
  const isOwner = role === 'owner'
  const flaggedExpensesQuery = useExpensesQuery({ flagged: true, enabled: isOwner && !isPractice })
  const unverifiedQuery = useUnverifiedPayments(isOwner && !isPractice)
  const expensesToCheck = isPractice
    ? PRACTICE_FLAGGED_EXPENSES.length
    : (flaggedExpensesQuery.data ?? []).filter((e) => !e.voided_at).length
  const upiToCheck = isPractice ? PRACTICE_UNVERIFIED.length : (unverifiedQuery.data?.length ?? 0)

  const home = isPractice
    ? PRACTICE_HOME
    : isHomeReport(homeQuery.data)
      ? homeQuery.data
      : null
  const approvalsCount =
    (isPractice ? PRACTICE_APPROVALS.length : approvalsCountLive) +
    (isOwner ? expensesToCheck : 0)

  const waitingItems: WaitingItem[] = home
    ? [
        {
          id: 'due',
          pic: 'money-due',
          count: home.dues_count,
          to: `${base}/s/due`,
          tone: 'text-[var(--sm-money-due)]',
        },
        {
          id: 'waiting',
          pic: 'person-arriving',
          count: home.pending_checkins,
          to: `${base}/s/waiting`,
          tone: 'text-[var(--sm-bed-booked)]',
        },
        {
          id: 'leaving',
          pic: 'bed-leaving',
          count: home.beds.on_notice,
          to: `${base}/s/leaving`,
          tone: 'text-[var(--sm-bed-leaving)]',
        },
        {
          id: 'complaint',
          pic: 'complaint',
          count: home.open_complaints,
          to: `${base}/s/complaint`,
          tone: 'text-[var(--sm-bed-leaving)]',
        },
        ...(role === 'owner'
          ? [
              {
                id: 'approvals',
                pic: 'approvals' as PicId,
                count: approvalsCount,
                to: `${base}/s/approvals`,
                tone: 'text-[var(--sm-money-due)]',
              },
              {
                id: 'upi',
                pic: 'upi-check' as PicId,
                count: upiToCheck,
                to: `${base}/s/upi`,
                tone: 'text-[var(--sm-bed-leaving)]',
              },
            ]
          : []),
      ]
    : []

  useEffect(() => {
    if (!home) return
    const totalWaiting = waitingItems.reduce((sum, w) => sum + w.count, 0)
    const today = new Date().toISOString().slice(0, 10)
    try {
      if (localStorage.getItem(DAILY_SPOKEN_KEY) !== today) {
        localStorage.setItem(DAILY_SPOKEN_KEY, today)
        void speak('waiting-summary', { count: totalWaiting })
      }
    } catch {
      // ignore blocked storage
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(home)])

  // The owner watches and decides; the caretaker does the work. So the owner has no Collect or Expense (money
  // reaches the owner through the caretaker) and the caretaker has My cash instead of Take cash.
  const dueTile: HomeTileDef = {
    id: 'due',
    pic: 'money-due',
    phraseKey: 'money-due',
    to: `${base}/s/due`,
    count: home?.dues_count,
    badgeTone: 'red',
  }
  const waitingTile: HomeTileDef = {
    id: 'waiting',
    pic: 'person-arriving',
    phraseKey: 'person-arriving',
    to: `${base}/s/waiting`,
    count: home?.pending_checkins,
    badgeTone: 'booked',
  }
  const complaintTile: HomeTileDef = {
    id: 'complaint',
    pic: 'complaint',
    phraseKey: 'complaint',
    to: `${base}/s/complaint`,
    count: home?.open_complaints,
    badgeTone: 'orange',
  }
  const bedsTile: HomeTileDef = {
    id: 'beds',
    pic: 'room',
    phraseKey: 'rooms',
    to: `${base}/s/beds`,
    count: home?.beds.vacant,
    badgeTone: 'green',
  }
  const tenantsTile: HomeTileDef = {
    id: 'tenants',
    pic: 'tenants',
    phraseKey: 'tenants',
    to: `${base}/s/people`,
  }
  const leavingTile: HomeTileDef = {
    id: 'leaving',
    pic: 'bed-leaving',
    phraseKey: 'bed-leaving',
    to: `${base}/s/leaving`,
    count: home?.beds.on_notice,
    badgeTone: 'orange',
  }

  const ownerTiles: HomeTileDef[] = [
    dueTile,
    {
      id: 'approvals',
      pic: 'approvals',
      phraseKey: 'approvals',
      to: `${base}/s/approvals`,
      count: approvalsCount,
      badgeTone: 'red',
    },
    {
      id: 'cash',
      pic: 'cash-handover',
      phraseKey: 'cash-handover',
      to: `${base}/s/cash`,
    },
    {
      id: 'month',
      pic: 'this-month',
      phraseKey: 'this-month',
      to: `${base}/s/month`,
    },
    waitingTile,
    bedsTile,
    tenantsTile,
    leavingTile,
    complaintTile,
    // Page 2: the occasional jobs. A UPI payment to check also shows in the strip above the tiles.
    {
      id: 'upi',
      pic: 'upi-check',
      phraseKey: 'upi-check',
      to: `${base}/s/upi`,
      count: upiToCheck,
    },
    {
      id: 'spends',
      pic: 'spends',
      phraseKey: 'spends',
      to: `${base}/s/spends`,
    },
    {
      id: 'activity',
      pic: 'activity',
      phraseKey: 'activity',
      to: `${base}/s/activity`,
    },
    {
      id: 'setup',
      pic: 'setup',
      phraseKey: 'setup',
      to: `${base}/s/setup`,
    },
    {
      id: 'account',
      pic: 'account',
      phraseKey: 'account',
      to: `${base}/s/account`,
    },
  ]

  const caretakerTiles: HomeTileDef[] = [
    {
      id: 'collect',
      pic: 'collect-rent',
      phraseKey: 'collect-rent',
      to: `${base}/s/collect`,
    },
    dueTile,
    {
      id: 'mycash',
      pic: 'my-cash',
      phraseKey: 'my-cash',
      to: `${base}/s/mycash`,
    },
    waitingTile,
    complaintTile,
    {
      id: 'expense',
      pic: 'expense',
      phraseKey: 'expense',
      to: `${base}/s/expense`,
    },
    bedsTile,
    tenantsTile,
    leavingTile,
    {
      id: 'today',
      pic: 'close-day',
      phraseKey: 'close-day',
      to: `${base}/s/today`,
    },
    {
      id: 'account',
      pic: 'account',
      phraseKey: 'account',
      to: `${base}/s/account`,
    },
  ]

  const tiles = role === 'owner' ? ownerTiles : caretakerTiles
  // Nine jobs fit one screen as a 3 x 3 grid; more than that pages.
  const pageSize = 9
  const totalPages = Math.ceil(tiles.length / pageSize)
  const visible = tiles.slice(page * pageSize, page * pageSize + pageSize)

  return (
    // On a short phone with long words (two-line Tamil labels on a 360 x 640 screen) the page scrolls a little
    // rather than slide the last row of pictures under the Home button.
    <div
      data-testid="simple-home"
      className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 pb-1"
    >
      {/* Owner: rent still to collect, and the cash caretakers hold for them. Caretaker: the cash in their hand,
          which the owner takes. */}
      {home && (
        <div className="flex shrink-0 flex-col rounded-card border-[color-mix(in_oklab,var(--brand)_35%,var(--line))] bg-[color-mix(in_oklab,var(--brand)_7%,var(--surface))]">
          <button
            type="button"
            data-testid="simple-money-card"
            onClick={() => {
              void speak(role === 'owner' ? 'money-due' : 'my-cash')
              navigate(role === 'owner' ? `${base}/s/due` : `${base}/s/mycash`)
            }}
            className="sm-press flex items-center justify-between gap-3 rounded-card px-4 py-3.5 text-left"
          >
            <span className="flex min-w-0 flex-col">
              <span className="text-[14px] font-semibold text-muted">
                {getPhraseText(
                  role === 'owner' ? 'money-due' : 'my-cash',
                  lang,
                )}
              </span>
              <span className="sm-tabular text-[30px] font-bold leading-tight tracking-[-0.02em] text-ink">
                {formatINR(
                  role === 'owner' ? home.dues_paise : home.cash_in_hand_paise,
                )}
              </span>
              {role === 'owner' && (
                <span className="flex items-center gap-1.5 text-[14px] font-semibold text-muted">
                  <Users className="size-4" aria-hidden="true" />
                  <span className="sm-tabular">{home.dues_count}</span>
                </span>
              )}
            </span>
            {/* Who is using the phone: the owner and the caretaker see different jobs. */}
            <span
              data-testid="simple-role-badge"
              className="flex shrink-0 flex-col items-center gap-1"
            >
              <Pic id={role === 'owner' ? 'owner' : 'caretaker'} size="md" />
              <span className="text-[13px] font-semibold text-muted">
                {getPhraseText(role === 'owner' ? 'owner' : 'caretaker', lang)}
              </span>
            </span>
          </button>
          {role === 'owner' && home.cash_in_hand_paise > 0 && (
            <button
              type="button"
              data-testid="simple-owner-cash"
              onClick={() => {
                void speak('cash-handover')
                navigate(`${base}/s/cash`)
              }}
              className="sm-press flex items-center gap-2 rounded-b-card border-t border-[color-mix(in_oklab,var(--brand)_20%,var(--line))] px-4 py-2 text-left"
            >
              <Pic id="cash-handover" size="sm" />
              <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-muted">
                {getPhraseText('cash-handover', lang)}
              </span>
              <span className="sm-tabular shrink-0 text-lg font-bold text-ink">
                {formatINR(home.cash_in_hand_paise)}
              </span>
            </button>
          )}
        </div>
      )}

      <WaitingStrip items={waitingItems} onNavigate={(to) => navigate(to)} />

      <div className="grid shrink-0 grid-cols-3 gap-x-2 gap-y-3 pt-1">
        {visible.map((t) => (
          <BigTile
            key={t.id}
            testId={`simple-tile-${t.id}`}
            pic={t.pic}
            phraseKey={t.phraseKey}
            onClick={() => navigate(t.to)}
          />
        ))}
      </div>

      {(prefs.helperPhone || totalPages > 1) && (
        <div className="mt-auto flex shrink-0 items-center justify-between gap-2">
          {prefs.helperPhone ? (
            <a
              href={`tel:${prefs.helperPhone}`}
              data-testid="simple-helper-call"
              aria-label="Call my helper"
              className={cn(ACTION_BTN, 'flex-1 bg-surface px-4')}
            >
              <ActionLabel pic="helper-call" phrase="helper-call" />
            </a>
          ) : (
            <div className="flex-1" />
          )}

          {totalPages > 1 && (
            <button
              type="button"
              data-testid="simple-home-more"
              aria-label="More"
              onClick={() => setPage((p) => (p + 1) % totalPages)}
              className={PAGER_BTN}
            >
              <ActionLabel pic="more" phrase="more" />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
