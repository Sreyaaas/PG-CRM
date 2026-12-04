import { useState, type CSSProperties } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '@/features/residents/api'
import {
  useSettlementPreviewQuery,
  useSettleMutation,
} from '@/features/settlement/api'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { PAGER_BTN } from '../parts/actionButton'
import { BigAmount } from '../parts/BigAmount'
import { CancelCountdown } from '../parts/CancelCountdown'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { ResultScreen } from '../parts/ResultScreen'
import { Pic } from '../pics/Pic'
import { PRACTICE_SETTLEMENT } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText } from '../voice/phrases'
import { sayAmount, type PhraseKey } from '../voice/speak'

type Step = 'numbers' | 'countdown' | 'result'

/**
 * The owner returns the deposit after a move-out. The numbers come from the server (deposit really paid, the exit
 * deduction the tenant accepted on day 1, rent still unpaid), so nothing is typed: pick cash or UPI for the refund,
 * hold to save, then send the settlement page on WhatsApp. A damage charge needs a note, so it lives on the full
 * page ("More").
 */
export function DepositReturn() {
  const { stayId = '' } = useParams()
  const [params] = useSearchParams()
  const residentId = params.get('resident')
  const navigate = useNavigate()
  const { isPractice, turnOff, prefs } = useSimpleMode()
  const lang = prefs.lang ?? 'en'

  const previewQuery = useSettlementPreviewQuery(
    isPractice ? undefined : stayId,
  )
  const settle = useSettleMutation(stayId)
  const preview = isPractice ? PRACTICE_SETTLEMENT : (previewQuery.data ?? null)

  const [step, setStep] = useState<Step>('numbers')
  const [method, setMethod] = useState<'cash' | 'upi'>('cash')
  const [result, setResult] = useState<{
    ok: boolean
    error?: string | null
    whatsappUrl?: string | null
  }>({
    ok: false,
  })

  const send = async () => {
    if (!preview) return
    if (isPractice) {
      setResult({ ok: true, whatsappUrl: 'https://wa.me/919000000002' })
      setStep('result')
      return
    }
    try {
      const done = await settle.mutateAsync({
        other_deductions_paise: 0,
        refund_method: preview.suggested_net_refund_paise > 0 ? method : null,
      })
      setResult({ ok: true, whatsappUrl: done.whatsapp_url })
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
        whatsappUrl={result.whatsappUrl}
        onHome={() => navigate('/owner')}
      />
    )
  }

  if (step === 'countdown') {
    return (
      <CancelCountdown
        seconds={5}
        onSend={() => void send()}
        onCancel={() => setStep('numbers')}
      />
    )
  }

  if (!preview) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <Pic id="cash-handover" size="xl" />
        {previewQuery.isError && (
          <span className="text-center text-base font-semibold text-muted">
            {getErrorMessage(previewQuery.error, 'Could not load')}
          </span>
        )}
      </div>
    )
  }

  const net = preview.suggested_net_refund_paise
  const lines: { key: PhraseKey; paise: number; minus: boolean }[] = [
    { key: 'deposit', paise: preview.deposit_held_paise, minus: false },
    { key: 'exit-deduction', paise: preview.exit_deduction_paise, minus: true },
    { key: 'dues', paise: preview.pending_dues_paise, minus: true },
  ]

  return (
    <div
      data-testid="deposit-return"
      className="flex flex-1 flex-col items-center justify-between gap-3 py-1"
    >
      <dl className="w-full divide-y divide-line rounded-card bg-surface px-4">
        {lines.map((l) => (
          <div
            key={l.key}
            data-testid={`deposit-${l.key}`}
            className="flex items-center justify-between py-2.5"
          >
            <dt className="text-base font-semibold text-muted">
              {getPhraseText(l.key, lang)}
            </dt>
            <dd
              className={cn(
                'sm-tabular text-lg font-bold',
                l.minus && l.paise > 0
                  ? 'text-[var(--sm-money-due)]'
                  : 'text-ink',
              )}
            >
              {l.minus && l.paise > 0 ? '−' : ''}
              {formatINR(l.paise)}
            </dd>
          </div>
        ))}
      </dl>

      <div
        data-testid="deposit-net"
        className="sm-card flex flex-col items-center gap-1 px-6 pb-3"
        style={
          {
            '--card-paint': net >= 0 ? 'var(--sm-ok)' : 'var(--sm-money-due)',
          } as CSSProperties
        }
      >
        <span className="text-base font-semibold text-muted">
          {getPhraseText(net >= 0 ? 'give-back' : 'still-owes', lang)}
        </span>
        <span onClick={() => void sayAmount(Math.abs(net))}>
          <BigAmount
            paise={Math.abs(net)}
            tone={net >= 0 ? 'ok' : 'danger'}
            interactive={false}
          />
        </span>
      </div>

      {net > 0 && (
        <div className="grid w-full grid-cols-2 gap-3" role="group">
          {(['cash', 'upi'] as const).map((m) => (
            <button
              key={m}
              type="button"
              data-testid={`deposit-method-${m}`}
              aria-pressed={method === m}
              onClick={() => setMethod(m)}
              className={cn(
                'sm-press flex min-h-20 flex-col items-center justify-center gap-1 rounded-card border-2 bg-surface p-2',
                method === m ? 'border-[var(--sm-ok)]' : 'border-transparent',
              )}
            >
              <Pic id={m === 'cash' ? 'cash' : 'upi-qr'} size="md" />
              <span className="text-sm font-bold text-ink">
                {getPhraseText(m === 'cash' ? 'cash' : 'upi-qr', lang)}
              </span>
            </button>
          ))}
        </div>
      )}

      <HoldToConfirm
        testId="deposit-confirm"
        onConfirm={() => setStep('countdown')}
      />
      {!isPractice && residentId && (
        <button
          type="button"
          data-testid="deposit-full-page"
          onClick={() => {
            turnOff()
            navigate(`/owner/residents/${residentId}/settlement/${stayId}`)
          }}
          className={cn(PAGER_BTN, 'self-end')}
        >
          <ActionLabel pic="more" phrase="more" />
        </button>
      )}
    </div>
  )
}
