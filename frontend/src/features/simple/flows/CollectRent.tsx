import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import QRCode from 'qrcode'
import { useAuth } from '@/features/auth/AuthContext'
import { useDuesQuery } from '@/features/dues/api'
import { useLogPayment } from '@/features/payments/api'
import { getErrorMessage } from '@/features/residents/api'
import { BedPicker, type BedOption } from '../parts/BedPicker'
import { BigAmount } from '../parts/BigAmount'
import { BuildingPicker, type BuildingOption } from '../parts/BuildingPicker'
import { CancelCountdown } from '../parts/CancelCountdown'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { NumberPad } from '../parts/NumberPad'
import { ResultScreen } from '../parts/ResultScreen'
import { RoomPicker } from '../parts/RoomPicker'
import { Pic } from '../pics/Pic'
import { PRACTICE_DUES } from '../practice/practiceData'
import { useSimpleMode } from '../simpleMode'
import { useSimpleBoards } from '../useSimpleBoards'
import { getPhraseText } from '../voice/phrases'
import { speak } from '../voice/speak'

type Step = 'building' | 'room' | 'bed' | 'amount' | 'method' | 'qr' | 'confirm' | 'countdown' | 'result'

export function CollectRent() {
  const navigate = useNavigate()
  const { membership } = useAuth()
  const { prefs, isPractice } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const base = membership?.role === 'owner' ? '/owner' : '/caretaker'

  const { properties, boards, isLoading } = useSimpleBoards()
  const duesQuery = useDuesQuery(null)
  const dues = useMemo(() => (isPractice ? PRACTICE_DUES : Array.isArray(duesQuery.data) ? duesQuery.data : []), [
    isPractice,
    duesQuery.data,
  ])
  const logPayment = useLogPayment()

  const [step, setStep] = useState<Step>('building')
  const [building, setBuilding] = useState<BuildingOption | null>(null)
  const [roomLabel, setRoomLabel] = useState<string | null>(null)
  const [selectedResidentId, setSelectedResidentId] = useState<string | null>(null)
  const [amountRupees, setAmountRupees] = useState('')
  const [method, setMethod] = useState<'cash' | 'upi'>('cash')
  const [utr, setUtr] = useState('')
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [result, setResult] = useState<{ ok: boolean; error?: string | null; whatsappUrl?: string | null }>({
    ok: false,
  })
  const idempotencyKeyRef = useRef<string>(crypto.randomUUID())

  const effectiveBuilding = useMemo(
    () => building ?? (properties.length === 1 ? { id: properties[0].id, name: properties[0].name } : null),
    [building, properties],
  )
  const effectiveStep: Step = step === 'building' && properties.length === 1 ? 'room' : step

  const activeBoard = useMemo(() => {
    if (effectiveBuilding) return boards.find((b) => b.property.id === effectiveBuilding.id) ?? null
    return boards.length === 1 ? boards[0] : null
  }, [boards, effectiveBuilding])

  const dueByResident = useMemo(() => {
    const m = new Map<string, (typeof dues)[number]>()
    for (const d of dues) {
      if (d.resident_id) m.set(d.resident_id, d)
    }
    return m
  }, [dues])

  const rooms = useMemo(() => {
    if (!activeBoard) return []
    return activeBoard.rooms.map((r) => {
      const hasDue = (r.beds ?? []).some((b) => b.stay?.resident?.id && dueByResident.has(b.stay.resident.id))
      return { id: r.id, label: r.label, hasDue }
    })
  }, [activeBoard, dueByResident])

  const roomBeds = useMemo((): BedOption[] => {
    if (!activeBoard || !roomLabel) return []
    const room = activeBoard.rooms.find((r) => r.label === roomLabel)
    if (!room) return []
    return (room.beds ?? [])
      .filter((b) => b.is_active && b.stay?.resident?.id)
      .map((b) => ({
        id: b.id,
        label: b.label,
        status: b.status as BedOption['status'],
        hasDue: Boolean(b.stay?.resident?.id && dueByResident.has(b.stay.resident.id)),
      }))
  }, [activeBoard, roomLabel, dueByResident])

  const paise = Number(amountRupees || '0') * 100

  useEffect(() => {
    if (step !== 'qr') return
    void speak('enter-upi-number')
    const rupees = Number(amountRupees || '0')
    const payload = `upi://pay?am=${rupees}&cu=INR`
    void QRCode.toDataURL(payload, { width: 220, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null))
  }, [step, amountRupees])

  const sendPayment = async () => {
    if (!selectedResidentId || paise <= 0) return
    if (isPractice) {
      setResult({ ok: true, whatsappUrl: 'https://wa.me/919000000001' })
      setStep('result')
      return
    }
    try {
      const payment = await logPayment.mutateAsync({
        residentId: selectedResidentId,
        amountPaise: paise,
        method,
        utr: method === 'upi' ? utr : null,
        invoiceId: null,
        notes: '',
        idempotencyKey: idempotencyKeyRef.current,
      })
      setResult({ ok: true, whatsappUrl: payment.whatsapp_url ?? null })
      setStep('result')
    } catch (err) {
      setResult({ ok: false, error: getErrorMessage(err, 'Could not save') })
      setStep('result')
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Pic id="collect-rent" size="xl" />
      </div>
    )
  }

  if (effectiveStep === 'building') {
    return (
      <BuildingPicker
        buildings={properties.map((p) => ({ id: p.id, name: p.name }))}
        onSelect={(b) => {
          setBuilding(b)
          setStep('room')
        }}
      />
    )
  }

  if (effectiveStep === 'room') {
    return (
      <RoomPicker
        rooms={rooms}
        onSelect={(r) => {
          setRoomLabel(r.label)
          setStep('bed')
        }}
      />
    )
  }

  if (effectiveStep === 'bed') {
    return (
      <BedPicker
        beds={roomBeds}
        onSelect={(bedOpt) => {
          const room = activeBoard?.rooms.find((r) => r.label === roomLabel)
          const rawBed = room?.beds?.find((b) => b.id === bedOpt.id)
          const resId = rawBed?.stay?.resident?.id ?? null
          if (!resId) return
          setSelectedResidentId(resId)
          const due = dueByResident.get(resId)
          const defaultRupees = due && due.outstanding_paise > 0 ? Math.round(due.outstanding_paise / 100) : 0
          setAmountRupees(defaultRupees > 0 ? String(defaultRupees) : '')
          setStep('amount')
        }}
      />
    )
  }

  if (effectiveStep === 'amount') {
    return (
      <div data-testid="collect-amount-step" className="flex flex-1 flex-col items-center justify-between gap-2">
        <BigAmount paise={paise} tone="ok" />
        <NumberPad value={amountRupees} onChange={setAmountRupees} maxLength={6} testIdPrefix="amount-pad" />
        <button
          type="button"
          data-testid="collect-amount-next"
          disabled={paise <= 0}
          onClick={() => setStep('method')}
          className="flex min-h-16 w-full max-w-xs items-center justify-center rounded-2xl border-2 border-green-600 bg-green-600 text-white shadow-sm disabled:opacity-40"
        >
          <Pic id="ok" size="md" />
        </button>
      </div>
    )
  }

  if (effectiveStep === 'method') {
    return (
      <div data-testid="collect-method-step" className="flex flex-1 flex-col items-center justify-center gap-4">
        <BigAmount paise={paise} />
        <div className="grid w-full grid-cols-2 gap-4">
          <button
            type="button"
            data-testid="collect-method-cash"
            onClick={() => {
              setMethod('cash')
              void speak('cash')
              setStep('confirm')
            }}
            className="flex min-h-[140px] flex-col items-center justify-center gap-2 rounded-2xl border border-green-600/40 bg-green-50/70 p-4 shadow-xs active:scale-95"
          >
            <Pic id="cash" size="lg" />
            <span className="text-sm font-semibold text-ink">{getPhraseText('cash', lang)}</span>
          </button>
          <button
            type="button"
            data-testid="collect-method-upi"
            onClick={() => {
              setMethod('upi')
              void speak('upi-qr')
              setStep('qr')
            }}
            className="flex min-h-[140px] flex-col items-center justify-center gap-2 rounded-2xl border border-blue-600/40 bg-blue-50/70 p-4 shadow-xs active:scale-95"
          >
            <Pic id="upi-qr" size="lg" />
            <span className="text-sm font-semibold text-ink">{getPhraseText('upi-qr', lang)}</span>
          </button>
        </div>
      </div>
    )
  }

  if (effectiveStep === 'qr') {
    return (
      <div data-testid="collect-qr-step" className="flex flex-1 flex-col items-center justify-between gap-1">
        {qrDataUrl && (
          <img src={qrDataUrl} alt="UPI QR" className="size-28 rounded-xl border border-line bg-white p-1" />
        )}
        <div
          data-testid="collect-utr-display"
          className="sm-tabular flex min-h-10 w-full max-w-xs items-center justify-center rounded-xl border-2 border-line bg-surface px-3 text-xl font-black tracking-widest text-ink"
        >
          {utr || '____________'}
        </div>
        <NumberPad value={utr} onChange={setUtr} maxLength={12} testIdPrefix="utr-pad" />
        <HoldToConfirm
          testId="collect-qr-confirm"
          disabled={utr.length !== 12}
          onConfirm={() => setStep('countdown')}
        />
      </div>
    )
  }

  if (effectiveStep === 'confirm') {
    return (
      <div data-testid="collect-confirm-step" className="flex flex-1 flex-col items-center justify-center gap-6">
        <Pic id={method === 'cash' ? 'cash' : 'upi-qr'} size="xl" />
        <BigAmount paise={paise} tone="ok" />
        <HoldToConfirm
          testId="collect-cash-confirm"
          onConfirm={() => setStep('countdown')}
        />
      </div>
    )
  }

  if (effectiveStep === 'countdown') {
    return (
      <CancelCountdown
        seconds={5}
        onSend={() => void sendPayment()}
        onCancel={() => setStep('method')}
      />
    )
  }

  return (
    <ResultScreen
      ok={result.ok}
      errorMessage={result.error}
      whatsappUrl={result.whatsappUrl}
      onHome={() => navigate(base)}
    />
  )
}
