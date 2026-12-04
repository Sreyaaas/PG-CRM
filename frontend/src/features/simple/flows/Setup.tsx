import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { getErrorMessage } from '@/features/residents/api'
import { cn } from '@/lib/utils'
import { ActionLabel } from '../parts/ActionLabel'
import { ACTION_BTN, PAGER_BTN } from '../parts/actionButton'
import { Pic } from '../pics/Pic'
import { setupInputClass } from '../parts/setupInput'
import { useCreateBuilding } from '../setupApi'
import { useSimpleMode } from '../simpleMode'
import { useSimpleBoards } from '../useSimpleBoards'
import { getPhraseText } from '../voice/phrases'
import { speak } from '../voice/speak'

/**
 * The owner's setup, one tap from home: every building (rooms and rent, UPI QR, who lets new tenants in), a new
 * building by name, and staff. Settings that need careful reading (late fee, notice rule, deposit) stay on the
 * full page behind "More".
 */
export function Setup() {
  const navigate = useNavigate()
  const { isPractice, prefs, turnOff } = useSimpleMode()
  const lang = prefs.lang ?? 'en'
  const { properties, isLoading } = useSimpleBoards()
  const create = useCreateBuilding()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    setError(null)
    if (isPractice) {
      navigate(`/owner/s/setup/b/${properties[0]?.id ?? 'practice-prop-1'}`)
      return
    }
    try {
      const saved = await create.mutateAsync(name)
      navigate(`/owner/s/setup/b/${saved.id}`)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save'))
    }
  }

  if (adding) {
    return (
      <div
        data-testid="setup-add-building"
        className="flex flex-1 flex-col items-center justify-center gap-4"
      >
        <Pic id="building" size="xl" />
        <label
          htmlFor="setup-building-name"
          className="text-lg font-semibold text-ink"
        >
          {getPhraseText('building-name', lang)}
        </label>
        <input
          id="setup-building-name"
          data-testid="setup-building-name"
          autoFocus
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={setupInputClass}
        />
        {error && (
          <p className="text-center text-base font-bold text-[var(--sm-cancel)]">
            {error}
          </p>
        )}
        <button
          type="button"
          data-testid="setup-building-save"
          disabled={name.trim().length < 2 || create.isPending}
          onClick={() => void save()}
          className={cn(
            ACTION_BTN,
            'w-full max-w-xs !border-transparent bg-[var(--sm-ok)]',
          )}
        >
          <ActionLabel pic="ok" phrase="save" tone="white" />
        </button>
        <button
          type="button"
          onClick={() => setAdding(false)}
          className={cn(PAGER_BTN, 'self-start')}
        >
          <ActionLabel pic="back" phrase="back" />
        </button>
      </div>
    )
  }

  return (
    <div
      data-testid="setup"
      className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-1"
    >
      {!isLoading &&
        properties.map((p) => (
          <button
            key={p.id}
            type="button"
            data-testid={`setup-building-${p.id}`}
            onClick={() => navigate(`/owner/s/setup/b/${p.id}`)}
            className="sm-press flex min-h-20 shrink-0 items-center gap-3 rounded-card bg-surface px-4 py-3 text-left"
          >
            <Pic id="building" size="sm" />
            <span className="min-w-0 flex-1 truncate text-lg font-semibold text-ink">
              {p.name}
            </span>
            <ChevronRight
              className="size-6 shrink-0 text-muted"
              aria-hidden="true"
            />
          </button>
        ))}
      <button
        type="button"
        data-testid="setup-add-building-btn"
        onClick={() => {
          void speak('add-building')
          setAdding(true)
        }}
        className={cn(ACTION_BTN, 'w-full shrink-0 bg-surface')}
      >
        <ActionLabel pic="add" phrase="add-building" />
      </button>
      <button
        type="button"
        data-testid="setup-staff-btn"
        onClick={() => navigate('/owner/s/setup/staff')}
        className={cn(ACTION_BTN, 'w-full shrink-0 bg-surface')}
      >
        <ActionLabel pic="staff" phrase="staff" />
      </button>
      {!isPractice && (
        <button
          type="button"
          data-testid="setup-full-page"
          onClick={() => {
            turnOff()
            navigate('/owner/settings')
          }}
          className={cn(PAGER_BTN, 'mt-auto shrink-0 self-end')}
        >
          <ActionLabel pic="more" phrase="more" />
        </button>
      )}
    </div>
  )
}
