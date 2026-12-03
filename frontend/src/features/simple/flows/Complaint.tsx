import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import {
  CATEGORY_LABELS,
  useComplaintsQuery,
  useCreateComplaint,
  useUpdateComplaint,
  type Complaint as ComplaintRow,
  type ComplaintCategory,
} from '@/features/complaints/api'
import { getErrorMessage } from '@/features/residents/api'
import { BuildingPicker, type BuildingOption } from '../parts/BuildingPicker'
import { CancelCountdown } from '../parts/CancelCountdown'
import { HoldToConfirm } from '../parts/HoldToConfirm'
import { ResultScreen } from '../parts/ResultScreen'
import { RoomPicker } from '../parts/RoomPicker'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { useSimpleMode } from '../simpleMode'
import { cn } from '@/lib/utils'
import { useSimpleBoards } from '../useSimpleBoards'
import { getPhraseText } from '../voice/phrases'
import { speak, type PhraseKey } from '../voice/speak'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'
import { AllClear } from '../parts/AllClear'
import { PRACTICE_COMPLAINTS } from '../practice/practiceData'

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

type Step =
  | 'list'
  | 'fix'
  | 'category'
  | 'building'
  | 'room'
  | 'confirm'
  | 'countdown'
  | 'result'

type OpenComplaint = Pick<
  ComplaintRow,
  'id' | 'category' | 'room_label' | 'bed_label' | 'title'
>

/**
 * Complaints in pictures: the open ones first, each with a big Fixed button (hold to mark it fixed), and a New
 * complaint button that walks through problem, building, room and photo.
 */
export function Complaint() {
  const navigate = useNavigate()
  const { membership } = useAuth()
  const { prefs, isPractice } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const base = membership?.role === 'owner' ? '/owner' : '/caretaker'

  const { properties, boards } = useSimpleBoards()
  const createComplaint = useCreateComplaint()
  const updateComplaint = useUpdateComplaint()
  const complaintsQuery = useComplaintsQuery()
  const open: OpenComplaint[] = useMemo(
    () =>
      isPractice
        ? (PRACTICE_COMPLAINTS as OpenComplaint[])
        : (complaintsQuery.data ?? []).filter((c) => c.status !== 'resolved'),
    [isPractice, complaintsQuery.data],
  )

  const [step, setStep] = useState<Step>('list')
  const [fixing, setFixing] = useState<OpenComplaint | null>(null)
  const [catPage, setCatPage] = useState(0)
  const [category, setCategory] = useState<ComplaintCategory | null>(null)
  const [building, setBuilding] = useState<BuildingOption | null>(null)
  const [roomId, setRoomId] = useState<string | null>(null)
  const [photoName, setPhotoName] = useState<string | null>(null)
  const [result, setResult] = useState<{ ok: boolean; error?: string | null }>({
    ok: false,
  })

  const effectiveBuilding = useMemo(
    () =>
      building ??
      (properties.length === 1
        ? { id: properties[0].id, name: properties[0].name }
        : null),
    [building, properties],
  )
  const effectiveStep: Step =
    step === 'building' && properties.length === 1 ? 'room' : step

  const activeBoard = useMemo(() => {
    if (effectiveBuilding)
      return boards.find((b) => b.property.id === effectiveBuilding.id) ?? null
    return boards.length === 1 ? boards[0] : null
  }, [boards, effectiveBuilding])

  const rooms = useMemo(
    () =>
      activeBoard
        ? activeBoard.rooms.map((r) => ({ id: r.id, label: r.label }))
        : [],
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

  const markFixed = async () => {
    if (!fixing) return
    if (isPractice) {
      setResult({ ok: true })
      setStep('result')
      return
    }
    try {
      await updateComplaint.mutateAsync({
        id: fixing.id,
        body: {
          status: 'resolved',
          resolution_note: getPhraseText('fixed', 'en'),
        },
      })
      setResult({ ok: true })
    } catch (err) {
      setResult({ ok: false, error: getErrorMessage(err, 'Could not save') })
    }
    setStep('result')
  }

  const newComplaintButton = (
    <button
      type="button"
      data-testid="complaint-new"
      onClick={() => {
        void speak('new-complaint')
        setStep('category')
      }}
      className={cn(ACTION_BTN, 'w-full shrink-0 bg-surface px-4')}
    >
      <ActionLabel pic="new-complaint" phrase="new-complaint" />
    </button>
  )

  if (effectiveStep === 'list') {
    if (!isPractice && complaintsQuery.isLoading) {
      return (
        <div className="flex flex-1 items-center justify-center">
          <Pic id="complaint" size="xl" />
        </div>
      )
    }
    return (
      <div
        data-testid="complaint-list"
        className="flex min-h-0 flex-1 flex-col gap-3"
      >
        {open.length === 0 ? (
          <AllClear topic="complaint" testId="complaint-none-open" />
        ) : (
          <ul className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-1">
            {open.map((c) => (
              <li
                key={c.id}
                data-testid={`complaint-open-${c.id}`}
                className="flex min-h-20 shrink-0 items-center gap-3 rounded-card bg-surface px-3 py-2"
              >
                <Pic id={`c-${c.category}` as PicId} size="md" />
                <span className="flex min-w-0 flex-1 flex-col">
                  {c.room_label && (
                    <span className="sm-room-number self-start">
                      {c.room_label}
                    </span>
                  )}
                  <span className="truncate text-base font-semibold text-ink">
                    {getPhraseText(`c-${c.category}` as PhraseKey, lang)}
                  </span>
                </span>
                <button
                  type="button"
                  data-testid={`complaint-fix-${c.id}`}
                  onClick={() => {
                    setFixing(c)
                    void speak('fixed')
                    setStep('fix')
                  }}
                  className="sm-press flex min-h-16 min-w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-control bg-[color-mix(in_oklab,var(--sm-ok)_14%,var(--surface))] px-2"
                >
                  <Pic id="fixed" size="sm" />
                  <span className="text-sm font-bold text-[var(--sm-ok)]">
                    {getPhraseText('fixed', lang)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {newComplaintButton}
      </div>
    )
  }

  if (effectiveStep === 'fix' && fixing) {
    return (
      <div
        data-testid="complaint-fix-step"
        className="flex flex-1 flex-col items-center justify-center gap-6"
      >
        <div className="relative">
          <Pic id={`c-${fixing.category}` as PicId} size="xl" />
          <span className="absolute -bottom-2 -right-3">
            <Pic id="fixed" size="sm" variant="disc" />
          </span>
        </div>
        {fixing.room_label && (
          <span className="sm-room-number">{fixing.room_label}</span>
        )}
        <span className="text-center text-xl font-semibold text-ink">
          {getPhraseText('fixed', lang)}
        </span>
        <HoldToConfirm
          testId="complaint-fix-confirm"
          onConfirm={() => void markFixed()}
        />
      </div>
    )
  }

  if (effectiveStep === 'category') {
    const pageSize = 6
    const totalPages = Math.ceil(CATEGORIES.length / pageSize)
    const slice = CATEGORIES.slice(
      catPage * pageSize,
      catPage * pageSize + pageSize,
    )
    return (
      <div
        data-testid="complaint-category-step"
        className="flex flex-1 flex-col justify-between gap-3"
      >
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
                  setBuilding({
                    id: properties[0].id,
                    name: properties[0].name,
                  })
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
      <div
        data-testid="complaint-confirm-step"
        className="flex flex-1 flex-col items-center justify-between gap-4 py-2"
      >
        <Pic
          id={category ? (`c-${category}` as PicId) : 'complaint'}
          size="xl"
        />

        <label className="flex min-h-20 w-full max-w-xs cursor-pointer flex-col items-center justify-center gap-1 rounded-card border-dashed bg-surface p-3 sm-press">
          <Pic id={photoName ? 'ok' : 'bill-photo'} size="md" />
          <span className="text-sm font-semibold text-ink">
            {getPhraseText('take-photo', lang)}
          </span>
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

        <HoldToConfirm
          testId="complaint-confirm"
          onConfirm={() => setStep('countdown')}
        />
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

  return (
    <ResultScreen
      ok={result.ok}
      errorMessage={result.error}
      onHome={() => navigate(base)}
    />
  )
}
