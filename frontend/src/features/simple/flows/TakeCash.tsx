import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCashBalances, useRecordHandover } from '@/features/cash/useCash'
import { getErrorMessage } from '@/features/residents/api'
import { BigAmount } from '../parts/BigAmount'
import { CancelCountdown } from '../parts/CancelCountdown'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { NumberPad } from '../parts/NumberPad'
import { ResultScreen } from '../parts/ResultScreen'
import { Pic } from '../pics/Pic'
import { PRACTICE_CASH_BALANCES } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'

type Step = 'pick' | 'amount' | 'countdown' | 'result'

export function TakeCash() {
  const navigate = useNavigate()
  const { isPractice } = useSimpleMode()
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
  const [amountRupees, setAmountRupees] = useState('')
  const [result, setResult] = useState<{ ok: boolean; error?: string | null }>({ ok: false })

  const paise = Number(amountRupees || '0') * 100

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
    if (balances.length === 0) {
      return (
        <div data-testid="simple-cash-empty" className="flex flex-1 flex-col items-center justify-center gap-4">
          <Pic id="cash" size="xl" />
        </div>
      )
    }

    return (
      <div data-testid="simple-cash-pick" className="grid grid-cols-1 gap-3">
        {balances.slice(0, 6).map((row) => {
          const bal = (row as { balance_paise?: number }).balance_paise ?? 0
          const uid = (row as { user_id?: string }).user_id ?? ''
          const name = (row as { full_name?: string }).full_name ?? 'Caretaker'
          return (
            <button
              key={uid}
              type="button"
              data-testid={`cash-caretaker-${uid}`}
              onClick={() => {
                setSelectedUser({ user_id: uid, full_name: name, balance_paise: bal })
                setAmountRupees(bal > 0 ? String(Math.round(bal / 100)) : '')
                setStep('amount')
              }}
              className="flex min-h-24 items-center justify-between gap-3 rounded-2xl border-2 border-line bg-surface px-4 py-3 shadow-sm active:scale-95"
            >
              <div className="flex items-center gap-3">
                <Pic id="caretaker" size="md" />
                <span className="text-lg font-extrabold text-ink">{name}</span>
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
      <div data-testid="simple-cash-amount" className="flex flex-1 flex-col items-center justify-between gap-2">
        <BigAmount paise={paise} tone="ok" />
        <NumberPad value={amountRupees} onChange={setAmountRupees} maxLength={6} testIdPrefix="cash-pad" />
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
