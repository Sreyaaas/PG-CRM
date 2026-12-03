import { Pic } from './pics/Pic'
import type { PicId } from './pics/pictures'
import { useSimpleMode } from './simpleMode'
import { PHRASES, getPhraseText, type PhraseKey } from './voice/phrases'

export interface WaitingItem {
  id: string
  pic: PicId
  count: number
  to: string
  tone: string
}

export function WaitingStrip({
  items,
  onNavigate,
}: {
  items: WaitingItem[]
  onNavigate: (to: string) => void
}) {
  const { prefs } = useSimpleMode()
  const nonZero = items.filter((item) => item.count > 0)
  if (nonZero.length === 0) return null

  // One card for today: each job that is waiting, its picture and how many, side by side.
  return (
    <div
      data-testid="waiting-strip"
      className="grid shrink-0 auto-cols-fr grid-flow-col divide-x divide-[var(--line)] overflow-hidden rounded-card border border-line bg-surface shadow-xs"
    >
      {nonZero.map((item) => (
        <button
          key={item.id}
          type="button"
          data-testid={`waiting-${item.id}`}
          onClick={() => onNavigate(item.to)}
          className="sm-ghost flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 px-0.5 py-2"
        >
          <span className="flex items-center gap-1.5">
            <Pic id={item.pic} size="sm" variant="bare" className="!size-6 !text-muted [&_svg]:!size-5" />
            <span className={`sm-tabular text-lg font-bold leading-none ${item.id === 'due' ? 'text-danger' : 'text-ink'}`}>
              {item.count}
            </span>
          </span>
          {item.pic in PHRASES && (
            // Never cut a word short: a long word wraps onto a second line instead of ending in "...".
            <span className="line-clamp-2 w-full text-center text-[10.5px] font-medium leading-tight text-muted [overflow-wrap:anywhere]">
              {getPhraseText(item.pic as PhraseKey, prefs.lang ?? 'en')}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
