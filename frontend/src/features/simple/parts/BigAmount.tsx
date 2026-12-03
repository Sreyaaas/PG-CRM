import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import { sayAmount } from '../voice/speak'

export interface BigAmountProps {
  paise: number
  tone?: 'default' | 'danger' | 'ok'
  interactive?: boolean
  className?: string
}

const TONE_CLASS: Record<NonNullable<BigAmountProps['tone']>, string> = {
  default: 'text-ink',
  danger: 'text-[var(--sm-money-due)]',
  ok: 'text-[var(--sm-ok)]',
}

export function BigAmount({ paise, tone = 'default', interactive = true, className }: BigAmountProps) {
  const classes = cn(
    'sm-amount inline-flex items-center justify-center rounded-xl px-2 py-1',
    interactive && 'transition-transform active:translate-y-0.5',
    TONE_CLASS[tone],
    className,
  )
  if (!interactive) {
    return (
      <span className={classes}>
        <span key={paise} className="sm-pop">
          {formatINR(paise)}
        </span>
      </span>
    )
  }
  return (
    <button type="button" onClick={() => void sayAmount(paise)} className={classes}>
      <span key={paise} className="sm-pop">
        {formatINR(paise)}
      </span>
    </button>
  )
}
