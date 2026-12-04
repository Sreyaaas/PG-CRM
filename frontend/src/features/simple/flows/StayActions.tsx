import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePropertyQuery } from '@/features/properties/api'
import {
  computeNoticeLastDay,
  getErrorMessage,
  getTodayIST,
  useGiveNoticeMutation,
  useMoveOutMutation,
  useWithdrawNoticeMutation,
} from '@/features/residents/api'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'
import { CancelCountdown } from '../parts/CancelCountdown'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { ResultScreen } from '../parts/ResultScreen'
import { Pic } from '../pics/Pic'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText } from '../voice/phrases'
import { speak } from '../voice/speak'

export interface StayForActions {
  id: string
  status: 'reserved' | 'active' | 'on_notice' | 'vacated'
  stay_type: 'monthly' | 'short_term'
  property_id: string
}

type Action = 'notice' | 'withdraw' | 'moveout'
type Step = 'pick' | 'confirm' | 'countdown' | 'result'

/**
 * Leaving, not leaving, or moved out today, for one tenant. Nobody picks a date: notice is today and the last day
 * follows the building's notice rule (shown before saving); move-out is today. The database enforces both for
 * caretakers. After a move-out the owner goes straight to returning the deposit.
 */
export function StayActions({
  residentId,
  stay,
  owesPaise,
  isOwner,
  onBack,
}: {
  residentId: string
  stay: StayForActions
  owesPaise: number
  isOwner: boolean
  onBack: () => void
}) {
  const navigate = useNavigate()
  const { isPractice, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const base = isOwner ? '/owner' : '/caretaker'
  const [step, setStep] = useState<Step>('pick')
  const [action, setAction] = useState<Action>('notice')
  const [result, setResult] = useState<{ ok: boolean; error?: string | null }>({
    ok: false,
  })
  const [today] = useState(getTodayIST)

  const propertyQuery = usePropertyQuery(
    isPractice ? undefined : stay.property_id,
  )
  const deadlineDay = isPractice ? 5 : propertyQuery.data?.notice_deadline_day
  const lastDay =
    deadlineDay !== undefined
      ? computeNoticeLastDay(today, deadlineDay)
      : null

  const giveNotice = useGiveNoticeMutation(residentId)
  const withdraw = useWithdrawNoticeMutation(residentId)
  const moveOut = useMoveOutMutation(residentId)

  const canGiveNotice = stay.stay_type === 'monthly' && stay.status === 'active'
  const canWithdraw = stay.status === 'on_notice'
  const canMoveOut = stay.status === 'active' || stay.status === 'on_notice'

  const dateText = (iso: string) =>
    new Intl.DateTimeFormat(`${lang}-IN`, {
      day: 'numeric',
      month: 'short',
      timeZone: 'Asia/Kolkata',
    }).format(new Date(`${iso}T00:00:00+05:30`))

  const send = async () => {
    if (isPractice) {
      setResult({ ok: true })
      setStep('result')
      return
    }
    try {
      if (action === 'notice') await giveNotice.mutateAsync({ stayId: stay.id })
      else if (action === 'withdraw') await withdraw.mutateAsync(stay.id)
      else
        await moveOut.mutateAsync({
          stayId: stay.id,
          actual_vacate_date: today,
        })
      if (action === 'moveout' && isOwner) {
        navigate(`${base}/s/deposit/${stay.id}?resident=${residentId}`)
        return
      }
      setResult({ ok: true })
    } catch (err) {
      setResult({ ok: false, error: getErrorMessage(err, 'Could not save') })
    }
    setStep('result')
  }

  if (step === 'result') {
    return (
      <ResultScreen
        ok={result.ok}
        errorMessage={result.error}
        onHome={() => navigate(base)}
      />
    )
  }

  if (step === 'countdown') {
    return (
      <CancelCountdown
        seconds={5}
        onSend={() => void send()}
        onCancel={() => setStep('confirm')}
      />
    )
  }

  if (step === 'confirm') {
    return (
      <div
        data-testid={`stay-confirm-${action}`}
        className="flex flex-1 flex-col items-center justify-center gap-6"
      >
        {action === 'notice' && (
          <div className="flex flex-col items-center gap-2">
            <Pic id="bed-leaving" size="xl" />
            <span className="text-lg font-semibold text-muted">
              {getPhraseText('last-day', lang)}
            </span>
            <span
              data-testid="stay-last-day"
              className="sm-tabular text-3xl font-bold text-[var(--sm-bed-leaving)]"
            >
              {lastDay ? dateText(lastDay) : '…'}
            </span>
          </div>
        )}
        {action === 'withdraw' && (
          <div className="flex flex-col items-center gap-2">
            <Pic id="bed-occupied" size="xl" />
            <span className="text-xl font-semibold text-ink">
              {getPhraseText('not-leaving', lang)}
            </span>
          </div>
        )}
        {action === 'moveout' && (
          <div className="flex flex-col items-center gap-2">
            <Pic id="exit" size="xl" />
            <span className="text-xl font-semibold text-ink">
              {getPhraseText('moved-out', lang)}
            </span>
            {owesPaise > 0 && (
              <span
                data-testid="stay-still-owes"
                className="flex items-center gap-2 rounded-card bg-[var(--sm-money-due-bg)] px-3 py-2 text-[var(--sm-money-due)]"
              >
                <Pic id="money-due" size="sm" />
                <span className="text-base font-semibold">
                  {getPhraseText('still-owes', lang)}
                </span>
                <span className="sm-tabular text-lg font-bold">
                  {formatINR(owesPaise)}
                </span>
              </span>
            )}
          </div>
        )}
        <HoldToConfirm
          testId="stay-confirm"
          disabled={action === 'notice' && !lastDay}
          onConfirm={() => setStep('countdown')}
        />
        <button
          type="button"
          onClick={() => setStep('pick')}
          className={PAGER_BTN}
        >
          <ActionLabel pic="back" phrase="back" />
        </button>
      </div>
    )
  }

  const choose = (a: Action) => {
    setAction(a)
    void speak(
      a === 'notice'
        ? 'give-notice'
        : a === 'withdraw'
          ? 'not-leaving'
          : 'moved-out',
    )
    setStep('confirm')
  }

  return (
    <div
      data-testid="stay-actions"
      className="flex flex-1 flex-col justify-center gap-4"
    >
      {canGiveNotice && (
        <button
          type="button"
          data-testid="stay-give-notice"
          onClick={() => choose('notice')}
          className={cn(ACTION_BTN, 'w-full bg-surface')}
        >
          <ActionLabel pic="bed-leaving" phrase="give-notice" />
        </button>
      )}
      {canWithdraw && (
        <button
          type="button"
          data-testid="stay-withdraw"
          onClick={() => choose('withdraw')}
          className={cn(ACTION_BTN, 'w-full bg-surface')}
        >
          <ActionLabel pic="bed-occupied" phrase="not-leaving" />
        </button>
      )}
      {canMoveOut && (
        <button
          type="button"
          data-testid="stay-move-out"
          onClick={() => choose('moveout')}
          className={cn(ACTION_BTN, 'w-full bg-surface')}
        >
          <ActionLabel pic="exit" phrase="moved-out" />
        </button>
      )}
      <button
        type="button"
        data-testid="stay-actions-back"
        onClick={onBack}
        className={cn(PAGER_BTN, 'self-start')}
      >
        <ActionLabel pic="back" phrase="back" />
      </button>
    </div>
  )
}
