import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePendingApprovalsCount } from '@/features/approvals/useDiscountRequests'
import { useAuth } from '@/features/auth/AuthContext'
import { isHomeReport, useHomeQuery } from '@/features/home/api'
import { BigTile } from './parts/BigTile'
import { Pic } from './pics/Pic'
import type { PicId } from './pics/pictures'
import { PRACTICE_APPROVALS, PRACTICE_HOME } from './practice/practiceData'
import { useSimpleMode } from './simpleMode'
import { speak, type PhraseKey } from './voice/speak'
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
  const base = role === 'owner' ? '/owner' : '/caretaker'

  const homeQuery = useHomeQuery()
  const approvalsCountLive = usePendingApprovalsCount()

  const home = isPractice
    ? PRACTICE_HOME
    : isHomeReport(homeQuery.data)
      ? homeQuery.data
      : null
  const approvalsCount = isPractice ? PRACTICE_APPROVALS.length : approvalsCountLive

  const waitingItems: WaitingItem[] = home
    ? [
        { id: 'due', pic: 'money-due', count: home.dues_count, to: `${base}/s/due`, tone: 'text-red-600' },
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
          tone: 'text-orange-600',
        },
        {
          id: 'complaint',
          pic: 'complaint',
          count: home.open_complaints,
          to: `${base}/s/complaint`,
          tone: 'text-orange-600',
        },
        ...(role === 'owner'
          ? [
              {
                id: 'approvals',
                pic: 'discount' as PicId,
                count: approvalsCount,
                to: `${base}/s/approvals`,
                tone: 'text-red-600',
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

  const ownerTiles: HomeTileDef[] = [
    { id: 'due', pic: 'money-due', phraseKey: 'money-due', to: `${base}/s/due`, count: home?.dues_count, badgeTone: 'red' },
    { id: 'approvals', pic: 'discount', phraseKey: 'discount', to: `${base}/s/approvals`, count: approvalsCount, badgeTone: 'red' },
    { id: 'cash', pic: 'cash-handover', phraseKey: 'cash-handover', to: `${base}/s/cash` },
    { id: 'beds', pic: 'bed-empty', phraseKey: 'bed-empty', to: `${base}/s/beds`, count: home?.beds.vacant, badgeTone: 'green' },
    { id: 'leaving', pic: 'bed-leaving', phraseKey: 'bed-leaving', to: `${base}/s/leaving`, count: home?.beds.on_notice, badgeTone: 'orange' },
    { id: 'complaint', pic: 'complaint', phraseKey: 'complaint', to: `${base}/s/complaint`, count: home?.open_complaints, badgeTone: 'orange' },
    { id: 'waiting', pic: 'person-arriving', phraseKey: 'person-arriving', to: `${base}/s/waiting`, count: home?.pending_checkins, badgeTone: 'booked' },
    { id: 'collect', pic: 'collect-rent', phraseKey: 'collect-rent', to: `${base}/s/collect` },
    { id: 'expense', pic: 'expense', phraseKey: 'expense', to: `${base}/s/expense` },
  ]

  const caretakerTiles: HomeTileDef[] = [
    { id: 'collect', pic: 'collect-rent', phraseKey: 'collect-rent', to: `${base}/s/collect` },
    { id: 'due', pic: 'money-due', phraseKey: 'money-due', to: `${base}/s/due`, count: home?.dues_count, badgeTone: 'red' },
    { id: 'beds', pic: 'bed-empty', phraseKey: 'bed-empty', to: `${base}/s/beds`, count: home?.beds.vacant, badgeTone: 'green' },
    { id: 'leaving', pic: 'bed-leaving', phraseKey: 'bed-leaving', to: `${base}/s/leaving`, count: home?.beds.on_notice, badgeTone: 'orange' },
    { id: 'complaint', pic: 'complaint', phraseKey: 'complaint', to: `${base}/s/complaint`, count: home?.open_complaints, badgeTone: 'orange' },
    { id: 'expense', pic: 'expense', phraseKey: 'expense', to: `${base}/s/expense` },
    { id: 'waiting', pic: 'person-arriving', phraseKey: 'person-arriving', to: `${base}/s/waiting`, count: home?.pending_checkins, badgeTone: 'booked' },
  ]

  const tiles = role === 'owner' ? ownerTiles : caretakerTiles
  const pageSize = 6
  const totalPages = Math.ceil(tiles.length / pageSize)
  const visible = tiles.slice(page * pageSize, page * pageSize + pageSize)

  return (
    <div data-testid="simple-home" className="flex min-h-0 flex-1 flex-col justify-between gap-2">
      <WaitingStrip items={waitingItems} onNavigate={(to) => navigate(to)} />

      <div className="grid grid-cols-2 gap-2.5">
        {visible.map((t) => (
          <BigTile
            key={t.id}
            testId={`simple-tile-${t.id}`}
            pic={t.pic}
            phraseKey={t.phraseKey}
            count={t.count}
            badgeTone={t.badgeTone}
            onClick={() => navigate(t.to)}
            className="min-h-[112px]"
          />
        ))}
      </div>

      <div className="flex shrink-0 items-center justify-between gap-2">
        {prefs.helperPhone ? (
          <a
            href={`tel:${prefs.helperPhone}`}
            data-testid="simple-helper-call"
            aria-label="Call my helper"
            className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-3 shadow-sm active:scale-95"
          >
            <Pic id="helper-call" size="sm" />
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
            className="flex min-h-14 min-w-20 items-center justify-center rounded-2xl border border-line bg-surface px-4 shadow-sm active:scale-95"
          >
            <Pic id="more" size="sm" />
          </button>
        )}
      </div>
    </div>
  )
}
