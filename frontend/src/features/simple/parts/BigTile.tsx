import { Volume2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText } from '../voice/phrases'
import { speak, type PhraseKey } from '../voice/speak'
import { useTapAction } from '../voice/useTapAction'

export interface BigTileProps {
  pic: PicId
  phraseKey: PhraseKey
  onClick: () => void
  count?: number
  badgeTone?: 'red' | 'green' | 'orange' | 'booked' | 'blue'
  label?: string
  testId?: string
  className?: string
}

const BADGE_BG: Record<NonNullable<BigTileProps['badgeTone']>, string> = {
  red: 'bg-red-600 text-white',
  green: 'bg-green-600 text-white',
  orange: 'bg-orange-600 text-white',
  booked: 'bg-[var(--sm-bed-booked)] text-white',
  blue: 'bg-blue-600 text-white',
}

export function BigTile({
  pic,
  phraseKey,
  onClick,
  count,
  badgeTone = 'blue',
  label,
  testId,
  className,
}: BigTileProps) {
  const { prefs } = useSimpleMode()
  const { primed, handleTap } = useTapAction(phraseKey, onClick)
  const displayLabel = label ?? getPhraseText(phraseKey, prefs.lang ?? 'en')

  return (
    <div
      className={cn(
        'relative flex min-h-[112px] flex-col items-center justify-center rounded-2xl border bg-surface p-3 shadow-xs transition-all hover:border-brand/50',
        primed ? 'border-brand ring-2 ring-brand/30' : 'border-line',
        className,
      )}
    >
      <button
        type="button"
        data-testid={testId}
        data-primed={String(primed)}
        onClick={handleTap}
        className="flex size-full flex-col items-center justify-center gap-2 rounded-xl focus:outline-none"
      >
        <div className="relative">
          <Pic id={pic} size="md" />
          {typeof count === 'number' && count > 0 && (
            <span
              className={cn(
                'sm-tabular absolute -right-2 -top-2 flex min-h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold shadow-xs',
                BADGE_BG[badgeTone],
              )}
            >
              {count}
            </span>
          )}
        </div>
        <span className="text-center text-[13.5px] font-semibold leading-snug text-ink">{displayLabel}</span>
      </button>

      {prefs.tapMode === 'confident' && (
        <button
          type="button"
          aria-label="Speak"
          onClick={(e) => {
            e.stopPropagation()
            void speak(phraseKey)
          }}
          className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-full bg-surface-2 text-muted hover:text-ink"
        >
          <Volume2 className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
