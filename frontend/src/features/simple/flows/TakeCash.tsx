import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCashBalances, useRecordHandover } from '@/features/cash/useCash'
import { getErrorMessage } from '@/features/residents/api'
import { BigAmount } from '../parts/BigAmount'
import { CancelCountdown } from '../parts/CancelCountdown'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { ResultScreen } from '../parts/ResultScreen'
import { AllClear } from '../parts/AllClear'
import { Pic } from '../pics/Pic'
import { PRACTICE_CASH_BALANCES } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { formatINR } from '@/lib/money'
import { getPhraseText } from '../voice/phrases'

type Step = 'pick' | 'amount' | 'countdown' | 'result'

/**
 * The owner takes the cash a caretaker is holding. The amount is what the app says they hold (rent collected in
 * cash, minus cash spent, minus earlier handovers), so nothing is typed: pick the caretaker, hold to save.
 */
export function TakeCash() {
  const navigate = useNavigate()
  const { isPractice, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const balancesQuery = useCashBalances()
  const handover = useRecordHandover()
  const idempotencyKeyRef = useRef<string>(crypto.randomUUID())

  const balances = isPractice
    ? PRACTICE_CASH_BALANCES
    : Array.isArray(balancesQuery.data)
      ? balancesQuery.data
      : []

  const [step, setStep] = useState<Step>('pick')
  const [selectedUser, setSelectedUser] = useState<{ user_id: string; full_name: string; balance_paise: number } | null>(
    null,
  )
  const [result, setResult] = useState<{ ok: boolean; error?: string | null }>({ ok: false })

  const paise = selectedUser?.balance_paise ?? 0

  const sendHandover = async () => {
    if (!selectedUser || paise <= 0) return
    if (isPractice) {
      setResult({ ok: true })
      setStep('result')
      return
    }
    try {
      await handover.mutateAsync({
        caretakerUserId: selectedUser.user_id,
        amountPaise: paise,
        notes: '',
        idempotencyKey: idempotencyKeyRef.current,
      })
      setResult({ ok: true })
      setStep('result')
    } catch (err) {
      setResult({ ok: false, error: getErrorMessage(err, 'Could not save') })
      setStep('result')
    }
  }

  if (!isPractice && balancesQuery.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="cash-handover" size="xl" />
      </div>
    )
  }

  if (step === 'pick') {
    if (balances.every((b) => b.in_hand_paise <= 0)) {
      return (
        <AllClear topic="cash" testId="simple-cash-empty" />
      )
    }

    return (
      <div data-testid="simple-cash-pick" className="my-auto grid grid-cols-1 gap-3">
        {balances.filter((b) => b.in_hand_paise > 0).slice(0, 6).map((row) => {
          const bal = row.in_hand_paise
          const uid = row.user_id
          const name = row.full_name
          return (
            <button
              key={uid}
              type="button"
              data-testid={`cash-caretaker-${uid}`}
              onClick={() => {
                setSelectedUser({ user_id: uid, full_name: name, balance_paise: bal })
                setStep('amount')
              }}
              className="flex min-h-24 items-center justify-between gap-3 rounded-card bg-surface px-4 py-3 sm-press"
            >
              <div className="flex items-center gap-3">
                <Pic id="caretaker" size="md" />
                <span className="text-lg font-semibold text-ink">{name}</span>
              </div>
              <BigAmount paise={bal} tone="ok" interactive={false} />
            </button>
          )
        })}
      </div>
    )
  }

  if (step === 'amount') {
    return (
      <div data-testid="simple-cash-amount" className="flex flex-1 flex-col items-center justify-center gap-6">
        <div className="flex items-center gap-3">
          <Pic id="caretaker" size="md" />
          <span className="text-xl font-semibold text-ink">{selectedUser?.full_name}</span>
        </div>
        <Pic id="cash-handover" size="xl" />
        <span data-testid="cash-take-label" className="sm-tabular text-center text-2xl font-bold text-ink">
          {getPhraseText('take-all', lang, { amount: formatINR(paise) })}
        </span>
        <HoldToConfirm
          testId="cash-confirm"
          disabled={paise <= 0}
          onConfirm={() => setStep('countdown')}
        />
      </div>
    )
  }

  if (step === 'countdown') {
    return (
      <CancelCountdown
        seconds={5}
        onSend={() => void sendHandover()}
        onCancel={() => setStep('amount')}
      />
    )
  }

  return <ResultScreen ok={result.ok} errorMessage={result.error} onHome={() => navigate('/owner')} />
}
