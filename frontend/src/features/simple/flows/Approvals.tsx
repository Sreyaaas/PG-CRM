import { useEffect, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDecideDiscount, usePendingDiscounts } from '@/features/approvals/useDiscountRequests'
import { BigAmount } from '../parts/BigAmount'
import { CancelCountdown } from '../parts/CancelCountdown'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { ResultScreen } from '../parts/ResultScreen'
import { Pic } from '../pics/Pic'
import { ExpenseCheck } from './ExpenseCheck'
import { PRACTICE_APPROVALS } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { sayAmount } from '../voice/speak'

type Step = 'review' | 'countdown' | 'result'

export function Approvals() {
  const navigate = useNavigate()
  const { isPractice } = useSimpleMode()
  const pendingQuery = usePendingDiscounts()

  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const decide = useDecideDiscount((msg) => setErrorMsg(msg))

  const [step, setStep] = useState<Step>('review')
  const [pendingDecision, setPendingDecision] = useState<'approved' | 'rejected' | null>(null)
  const [resultOk, setResultOk] = useState(false)

  const list = isPractice
    ? PRACTICE_APPROVALS
    : Array.isArray(pendingQuery.data)
      ? pendingQuery.data
      : []

  const current = list[0] as
    | {
        id: string
        requested_by_name?: string
        floor_rent_paise?: number
        requested_rent_paise?: number
        bed_label?: string
      }
    | undefined

  useEffect(() => {
    if (step === 'review' && current) {
      const oldAmt = current.floor_rent_paise ?? 0
      const newAmt = current.requested_rent_paise ?? 0
      void sayAmount(oldAmt).then(() => sayAmount(newAmt))
    }
  }, [step, current])

  const sendDecision = async () => {
    if (!current || !pendingDecision) return
    if (isPractice) {
      setResultOk(true)
      setStep('result')
      return
    }
    try {
      setErrorMsg(null)
      await decide.mutateAsync({ id: current.id, decision: pendingDecision })
      setResultOk(true)
      setStep('result')
    } catch (err) {
      setResultOk(false)
      if (!errorMsg && err instanceof Error) setErrorMsg(err.message)
      setStep('result')
    }
  }

  if (!isPractice && pendingQuery.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="approvals" size="xl" />
      </div>
    )
  }

  if (step === 'countdown') {
    return (
      <CancelCountdown
        seconds={5}
        onSend={() => void sendDecision()}
        onCancel={() => {
          setPendingDecision(null)
          setStep('review')
        }}
      />
    )
  }

  if (step === 'result') {
    return <ResultScreen ok={resultOk} errorMessage={errorMsg} onHome={() => navigate('/owner')} />
  }

  // Discount requests first; once none are left, no-bill spends from the caretakers.
  if (!current) return <ExpenseCheck />

  return (
    <div data-testid="simple-approvals" className="flex flex-1 flex-col items-center justify-between gap-3 py-2">
      <div className="flex items-center gap-4">
        <Pic id="caretaker" size="md" />
        <Pic id="bed-empty" size="md" />
        {current.bed_label && <span className="sm-room-number">{current.bed_label}</span>}
      </div>

      <div className="sm-card flex flex-col items-center gap-2 px-6 pb-4"
        style={{ '--card-paint': 'var(--sm-money-due)' } as CSSProperties}>
        <div className="opacity-65 line-through">
          <BigAmount paise={current.floor_rent_paise ?? 0} />
        </div>
        <Pic id="discount" size="md" />
        <BigAmount paise={current.requested_rent_paise ?? 0} tone="danger" />
      </div>

      <div className="flex w-full items-center justify-between gap-4">
        <HoldToConfirm
          testId="approval-reject"
          pic="reject"
          tone="reject"
          ariaLabel="Hold to reject"
          className="flex-1"
          onConfirm={() => {
            setPendingDecision('rejected')
            setStep('countdown')
          }}
        />
        <HoldToConfirm
          testId="approval-approve"
          pic="approve"
          tone="approve"
          ariaLabel="Hold to approve"
          className="flex-1"
          onConfirm={() => {
            setPendingDecision('approved')
            setStep('countdown')
          }}
        />
      </div>
    </div>
  )
}
