import { Pic } from './pics/Pic'
import type { PicId } from './pics/pictures'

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
  const nonZero = items.filter((item) => item.count > 0)
  if (nonZero.length === 0) return null

  return (
    <div
      data-testid="waiting-strip"
      className="flex shrink-0 items-center gap-2 overflow-hidden py-1"
    >
      {nonZero.map((item) => (
        <button
          key={item.id}
          type="button"
          data-testid={`waiting-${item.id}`}
          onClick={() => onNavigate(item.to)}
          className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-2 py-1 shadow-sm active:scale-95"
        >
          <Pic id={item.pic} size="sm" />
          <span className={`sm-tabular text-lg font-black ${item.tone}`}>{item.count}</span>
        </button>
      ))}
    </div>
  )
}
