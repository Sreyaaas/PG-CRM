import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ApiError } from '@/api/client'
import {
  useExpensesQuery,
  useProofUrl,
  useReviewExpense,
  useVoidExpense,
} from '@/features/expenses/api'
import { useStaffQuery } from '@/features/staff/useStaff'
import { AllClear } from '../parts/AllClear'
import { BigAmount } from '../parts/BigAmount'
import { CancelCountdown } from '../parts/CancelCountdown'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { ResultScreen } from '../parts/ResultScreen'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { PRACTICE_FLAGGED_EXPENSES } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { sayAmount } from '../voice/speak'

/** Saved on the void in the full app's words, since the owner types nothing here. */
const NOT_OK_REASON = 'Owner said this spend is not OK'

interface ExpenseRow {
  id: string
  category: string
  amount_paise: number
  notes: string | null
  proof_path: string
  who: string | null
}

function ProofPhoto({ proofPath }: { proofPath: string }) {
  const query = useProofUrl(proofPath)
  if (!query.data) return null
  return (
    <a
      href={query.data}
      target="_blank"
      rel="noreferrer"
      aria-label="Open the photo"
    >
      <img
        src={query.data}
        alt=""
        data-testid="expense-check-photo"
        className="max-h-44 w-full rounded-card border border-line object-cover"
      />
    </a>
  )
}

/**
 * A caretaker's spend with no bill (photo, place and time instead) waits for the owner: OK keeps it, Not OK voids it
 * and the cash goes back into the caretaker's hand. One at a time, oldest first, like the discount requests.
 */
export function ExpenseCheck() {
  const navigate = useNavigate()
  const { isPractice } = useSimpleMode()
  const query = useExpensesQuery({ flagged: true, enabled: !isPractice })
  const staffQuery = useStaffQuery()
  const review = useReviewExpense()
  const voidExpense = useVoidExpense()
  const [step, setStep] = useState<'review' | 'countdown' | 'result'>('review')
  const [decision, setDecision] = useState<'ok' | 'not-ok'>('ok')
  const [result, setResult] = useState<{ ok: boolean; error?: string | null }>({
    ok: false,
  })

  const staffName = (id: string) =>
    Array.isArray(staffQuery.data)
      ? (staffQuery.data.find((m) => m.user_id === id)?.full_name ?? null)
      : null
  const rows: ExpenseRow[] = isPractice
    ? PRACTICE_FLAGGED_EXPENSES.map((e) => ({ ...e, who: e.created_by_name }))
    : (query.data ?? [])
        .filter((e) => !e.voided_at)
        .map((e) => ({
          id: e.id,
          category: e.category,
          amount_paise: e.amount_paise,
          notes: e.notes,
          proof_path: e.proof_path,
          who: staffName(e.created_by),
        }))
  const current = rows[0]

  useEffect(() => {
    if (step === 'review' && current) void sayAmount(current.amount_paise)
  }, [step, current])

  const send = async () => {
    if (!current) return
    if (isPractice) {
      setResult({ ok: true })
      setStep('result')
      return
    }
    try {
      if (decision === 'ok') await review.mutateAsync({ id: current.id })
      else
        await voidExpense.mutateAsync({ id: current.id, reason: NOT_OK_REASON })
      setResult({ ok: true })
    } catch (err) {
      setResult({
        ok: false,
        error: err instanceof ApiError ? err.message : 'Could not save',
      })
    }
    setStep('result')
  }

  if (step === 'result') {
    return (
      <ResultScreen
        ok={result.ok}
        errorMessage={result.error}
        onHome={() => navigate('/owner')}
      />
    )
  }
  if (step === 'countdown') {
    return (
      <CancelCountdown
        seconds={5}
        onSend={() => void send()}
        onCancel={() => setStep('review')}
      />
    )
  }
  if (!isPractice && query.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="expense" size="xl" />
      </div>
    )
  }
  if (!current)
    return <AllClear topic="approvals" testId="simple-approvals-empty" />

  return (
    <div
      data-testid="expense-check"
      className="flex flex-1 flex-col items-center justify-between gap-3 py-2"
    >
      <div className="flex items-center gap-3">
        <Pic id={`e-${current.category}` as PicId} size="lg" />
        {current.who && (
          <span className="flex items-center gap-1 text-lg font-semibold text-muted">
            <Pic
              id="caretaker"
              size="sm"
              variant="bare"
              className="!size-6 !text-muted"
            />
            {current.who}
          </span>
        )}
      </div>
      {current.proof_path && <ProofPhoto proofPath={current.proof_path} />}
      {current.notes && (
        <p className="text-center text-base text-ink">{current.notes}</p>
      )}
      <BigAmount paise={current.amount_paise} />
      <div className="flex w-full items-center justify-between gap-3">
        <HoldToConfirm
          testId="expense-check-not-ok"
          pic="reject"
          tone="reject"
          ariaLabel="Hold: not OK"
          className="flex-1"
          onConfirm={() => {
            setDecision('not-ok')
            setStep('countdown')
          }}
        />
        <HoldToConfirm
          testId="expense-check-ok"
          pic="approve"
          tone="approve"
          ariaLabel="Hold: OK"
          className="flex-1"
          onConfirm={() => {
            setDecision('ok')
            setStep('countdown')
          }}
        />
      </div>
    </div>
  )
}
