import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import {
  uploadExpenseProof,
  useCreateExpense,
  type ExpenseCategory,
  type UploadContentType,
} from '@/features/expenses/api'
import { getErrorMessage, getTodayIST } from '@/features/residents/api'
import { BigAmount } from '../parts/BigAmount'
import { BuildingPicker, type BuildingOption } from '../parts/BuildingPicker'
import { CancelCountdown } from '../parts/CancelCountdown'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { NumberPad } from '../parts/NumberPad'
import { ResultScreen } from '../parts/ResultScreen'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { useSimpleMode } from '../simpleMode'
import { useSimpleBoards } from '../useSimpleBoards'
import { getPhraseText } from '../voice/phrases'
import { speak, type PhraseKey } from '../voice/speak'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'
import { cn } from '@/lib/utils'

const EXPENSE_CATEGORIES: { category: ExpenseCategory; pic: PicId }[] = [
  { category: 'water_tanker', pic: 'e-water_tanker' },
  { category: 'electricity_bescom', pic: 'e-electricity_bescom' },
  { category: 'groceries', pic: 'e-groceries' },
  { category: 'gas_lpg', pic: 'e-gas_lpg' },
  { category: 'maintenance_repairs', pic: 'e-maintenance_repairs' },
  { category: 'cleaning', pic: 'e-cleaning' },
  { category: 'internet', pic: 'e-internet' },
  { category: 'staff_salary', pic: 'e-staff_salary' },
  { category: 'security', pic: 'e-security' },
  { category: 'other', pic: 'e-other' },
]

type Step = 'building' | 'category' | 'amount' | 'photo' | 'countdown' | 'result'

export function Expense() {
  const navigate = useNavigate()
  const { membership } = useAuth()
  const { prefs, isPractice } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const orgId = membership?.org_id ?? ''
  const base = membership?.role === 'owner' ? '/owner' : '/caretaker'

  const { properties } = useSimpleBoards()
  const createExpense = useCreateExpense()
  const idempotencyKeyRef = useRef<string>(crypto.randomUUID())

  const [step, setStep] = useState<Step>('building')
  const [building, setBuilding] = useState<BuildingOption | null>(null)
  const [catPage, setCatPage] = useState(0)
  const [category, setCategory] = useState<ExpenseCategory | null>(null)
  const [amountRupees, setAmountRupees] = useState('')
  const [billFile, setBillFile] = useState<File | null>(null)
  const [result, setResult] = useState<{ ok: boolean; error?: string | null }>({ ok: false })

  const effectiveBuilding =
    building ?? (properties.length === 1 ? { id: properties[0].id, name: properties[0].name } : null)
  const effectiveStep: Step = step === 'building' && properties.length === 1 ? 'category' : step

  const paise = Number(amountRupees || '0') * 100

  const submitExpense = async () => {
    if (!effectiveBuilding || !category || paise <= 0 || !billFile) return
    if (isPractice) {
      setResult({ ok: true })
      setStep('result')
      return
    }
    try {
      const contentType = (billFile.type || 'image/jpeg') as UploadContentType
      const proofPath = await uploadExpenseProof(orgId, effectiveBuilding.id, billFile, contentType, billFile.size)
      await createExpense.mutateAsync({
        idempotencyKey: idempotencyKeyRef.current,
        body: {
          property_id: effectiveBuilding.id,
          category,
          amount_paise: paise,
          expense_date: getTodayIST(),
          bill_mode: 'has_bill',
          proof_path: proofPath,
          paid_from: membership?.role === 'owner' ? 'owner_direct' : 'caretaker_cash',
        },
      })
      setResult({ ok: true })
      setStep('result')
    } catch (err) {
      setResult({ ok: false, error: getErrorMessage(err, 'Could not save') })
      setStep('result')
    }
  }

  if (effectiveStep === 'building') {
    return (
      <BuildingPicker
        buildings={properties.map((p) => ({ id: p.id, name: p.name }))}
        onSelect={(b) => {
          setBuilding(b)
          setStep('category')
        }}
      />
    )
  }

  if (effectiveStep === 'category') {
    const pageSize = 6
    const totalPages = Math.ceil(EXPENSE_CATEGORIES.length / pageSize)
    const slice = EXPENSE_CATEGORIES.slice(catPage * pageSize, catPage * pageSize + pageSize)
    return (
      <div data-testid="expense-category-step" className="flex flex-1 flex-col justify-between gap-3">
        <div className="my-auto grid grid-cols-2 gap-3">
          {slice.map((item) => (
            <button
              key={item.category}
              type="button"
              data-testid={`expense-cat-${item.category}`}
              onClick={() => {
                setCategory(item.category)
                void speak(item.pic as PhraseKey)
                setStep('amount')
              }}
              className="flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-card bg-surface p-3 sm-press"
            >
              <Pic id={item.pic} size="md" />
              <span className="text-center text-sm font-semibold leading-snug text-ink">
                {getPhraseText(item.pic as PhraseKey, lang)}
              </span>
            </button>
          ))}
        </div>
        {totalPages > 1 && (
          <div className="flex justify-end">
            <button
              type="button"
              data-testid="expense-cat-more"
              onClick={() => setCatPage((p) => (p + 1) % totalPages)}
              className={PAGER_BTN}
            >
              <ActionLabel pic="more" phrase="more" />
            </button>
          </div>
        )}
      </div>
    )
  }

  if (effectiveStep === 'amount') {
    return (
      <div data-testid="expense-amount-step" className="flex flex-1 flex-col items-center justify-between gap-2">
        <BigAmount paise={paise} />
        <NumberPad value={amountRupees} onChange={setAmountRupees} maxLength={6} testIdPrefix="expense-pad" />
        <button
          type="button"
          data-testid="expense-amount-next"
          disabled={paise <= 0}
          onClick={() => setStep('photo')}
          className={cn(ACTION_BTN, 'w-full max-w-xs !border-transparent bg-[var(--sm-ok)]')}
        >
          <ActionLabel pic="ok" phrase="next" tone="white" />
        </button>
      </div>
    )
  }

  if (effectiveStep === 'photo') {
    return (
      <div data-testid="expense-photo-step" className="flex flex-1 flex-col items-center justify-between gap-4 py-2">
        <BigAmount paise={paise} />

        <label className="flex min-h-32 w-full max-w-xs cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-dashed bg-surface p-4 sm-press">
          <Pic id={billFile ? 'ok' : 'bill-photo'} size="xl" />
          <span className="text-base font-semibold text-ink">{getPhraseText('bill-photo', lang)}</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            data-testid="expense-bill-input"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) setBillFile(file)
            }}
          />
        </label>

        <HoldToConfirm
          testId="expense-confirm"
          disabled={!billFile}
          onConfirm={() => setStep('countdown')}
        />
      </div>
    )
  }

  if (effectiveStep === 'countdown') {
    return (
      <CancelCountdown
        seconds={5}
        onSend={() => void submitExpense()}
        onCancel={() => setStep('photo')}
      />
    )
  }

  return <ResultScreen ok={result.ok} errorMessage={result.error} onHome={() => navigate(base)} />
}
