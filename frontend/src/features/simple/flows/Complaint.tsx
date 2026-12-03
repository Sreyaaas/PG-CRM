import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import { CATEGORY_LABELS, useCreateComplaint, type ComplaintCategory } from '@/features/complaints/api'
import { getErrorMessage } from '@/features/residents/api'
import { BuildingPicker, type BuildingOption } from '../parts/BuildingPicker'
import { CancelCountdown } from '../parts/CancelCountdown'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { ResultScreen } from '../parts/ResultScreen'
import { RoomPicker } from '../parts/RoomPicker'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { useSimpleMode } from '../simpleMode'
import { useSimpleBoards } from '../useSimpleBoards'
import { getPhraseText } from '../voice/phrases'
import { speak, type PhraseKey } from '../voice/speak'
import { ActionLabel } from '../parts/ActionLabel'
import { PAGER_BTN } from '../parts/actionButton'

const CATEGORIES: { category: ComplaintCategory; pic: PicId }[] = [
  { category: 'water', pic: 'c-water' },
  { category: 'electricity', pic: 'c-electricity' },
  { category: 'wifi', pic: 'c-wifi' },
  { category: 'plumbing', pic: 'c-plumbing' },
  { category: 'ac', pic: 'c-ac' },
  { category: 'cleaning', pic: 'c-cleaning' },
  { category: 'food', pic: 'c-food' },
  { category: 'security', pic: 'c-security' },
  { category: 'other', pic: 'c-other' },
]

type Step = 'category' | 'building' | 'room' | 'confirm' | 'countdown' | 'result'

export function Complaint() {
  const navigate = useNavigate()
  const { membership } = useAuth()
  const { prefs, isPractice } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const base = membership?.role === 'owner' ? '/owner' : '/caretaker'

  const { properties, boards } = useSimpleBoards()
  const createComplaint = useCreateComplaint()

  const [step, setStep] = useState<Step>('category')
  const [catPage, setCatPage] = useState(0)
  const [category, setCategory] = useState<ComplaintCategory | null>(null)
  const [building, setBuilding] = useState<BuildingOption | null>(null)
  const [roomId, setRoomId] = useState<string | null>(null)
  const [photoName, setPhotoName] = useState<string | null>(null)
  const [result, setResult] = useState<{ ok: boolean; error?: string | null }>({ ok: false })

  const effectiveBuilding = useMemo(
    () => building ?? (properties.length === 1 ? { id: properties[0].id, name: properties[0].name } : null),
    [building, properties],
  )
  const effectiveStep: Step = step === 'building' && properties.length === 1 ? 'room' : step

  const activeBoard = useMemo(() => {
    if (effectiveBuilding) return boards.find((b) => b.property.id === effectiveBuilding.id) ?? null
    return boards.length === 1 ? boards[0] : null
  }, [boards, effectiveBuilding])

  const rooms = useMemo(
    () => (activeBoard ? activeBoard.rooms.map((r) => ({ id: r.id, label: r.label })) : []),
    [activeBoard],
  )

  const submitComplaint = async () => {
    if (!category || !effectiveBuilding) return
    if (isPractice) {
      setResult({ ok: true })
      setStep('result')
      return
    }
    try {
      await createComplaint.mutateAsync({
        property_id: effectiveBuilding.id,
        room_id: roomId,
        category,
        title: CATEGORY_LABELS[category],
        priority: 'normal',
      })
      setResult({ ok: true })
      setStep('result')
    } catch (err) {
      setResult({ ok: false, error: getErrorMessage(err, 'Could not save') })
      setStep('result')
    }
  }

  if (effectiveStep === 'category') {
    const pageSize = 6
    const totalPages = Math.ceil(CATEGORIES.length / pageSize)
    const slice = CATEGORIES.slice(catPage * pageSize, catPage * pageSize + pageSize)
    return (
      <div data-testid="complaint-category-step" className="flex flex-1 flex-col justify-between gap-3">
        <div className="my-auto grid grid-cols-2 gap-3">
          {slice.map((item) => (
            <button
              key={item.category}
              type="button"
              data-testid={`complaint-cat-${item.category}`}
              onClick={() => {
                setCategory(item.category)
                void speak(item.pic as PhraseKey)
                setStep(properties.length === 1 ? 'room' : 'building')
                if (properties.length === 1) {
                  setBuilding({ id: properties[0].id, name: properties[0].name })
                }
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
              data-testid="complaint-cat-more"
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
          setRoomId(r.id)
          setStep('confirm')
        }}
      />
    )
  }

  if (effectiveStep === 'confirm') {
    return (
      <div data-testid="complaint-confirm-step" className="flex flex-1 flex-col items-center justify-between gap-4 py-2">
        <Pic id={category ? (`c-${category}` as PicId) : 'complaint'} size="xl" />

        <label className="flex min-h-20 w-full max-w-xs cursor-pointer flex-col items-center justify-center gap-1 rounded-card border-dashed bg-surface p-3 sm-press">
          <Pic id={photoName ? 'ok' : 'bill-photo'} size="md" />
          <span className="text-sm font-semibold text-ink">{getPhraseText('take-photo', lang)}</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            data-testid="complaint-photo-input"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) setPhotoName(file.name)
            }}
          />
        </label>

        <HoldToConfirm testId="complaint-confirm" onConfirm={() => setStep('countdown')} />
      </div>
    )
  }

  if (effectiveStep === 'countdown') {
    return (
      <CancelCountdown
        seconds={5}
        onSend={() => void submitComplaint()}
        onCancel={() => setStep('confirm')}
      />
    )
  }

  return <ResultScreen ok={result.ok} errorMessage={result.error} onHome={() => navigate(base)} />
}
