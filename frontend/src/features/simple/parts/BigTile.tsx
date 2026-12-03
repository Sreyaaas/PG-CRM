import { cn } from '@/lib/utils'
import { Pic } from '../pics/Pic'
import type { PicId } from '../pics/pictures'
import { useSimpleMode } from '../simpleMode'
import { getPhraseText } from '../voice/phrases'
import type { PhraseKey } from '../voice/speak'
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

/**
 * A home job, like an icon in a payments app: a round button with the picture, the name underneath, and a small
 * count badge. The badge is red only for what needs the owner now (rent not paid, price to approve).
 */
export function BigTile({ pic, phraseKey, onClick, count, badgeTone = 'blue', label, testId, className }: BigTileProps) {
  const { prefs } = useSimpleMode()
  const { primed, handleTap } = useTapAction(phraseKey, onClick)
  const displayLabel = label ?? getPhraseText(phraseKey, prefs.lang ?? 'en')
  const hasCount = typeof count === 'number' && count > 0

  return (
    <button
      type="button"
      data-testid={testId}
      data-primed={String(primed)}
      onClick={handleTap}
      className={cn('sm-ghost group flex flex-col items-center gap-1.5 rounded-card px-1 py-1.5 text-ink', className)}
    >
      <span
        className={cn(
          'relative flex size-16 items-center justify-center rounded-full [@media(min-height:800px)]:size-[72px] border border-line bg-surface shadow-xs',
          primed && 'outline-2 outline-offset-2 outline-ink',
        )}
      >
        <Pic id={pic} size="md" variant="bare" className="!text-ink" />
        {hasCount && (
          <span
            className={cn(
              'sm-tabular absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[13px] font-bold ring-2 ring-[var(--page)]',
              badgeTone === 'red' ? 'bg-danger text-[var(--sm-on-status)]' : 'bg-ink text-[var(--surface)]',
            )}
          >
            {count}
          </span>
        )}
      </span>
      <span className="line-clamp-2 text-center text-[14px] font-semibold leading-tight">{displayLabel}</span>
    </button>
  )
}
