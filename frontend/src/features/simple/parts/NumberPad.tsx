import { Delete } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface NumberPadProps {
  value: string
  onChange: (next: string) => void
  maxLength?: number
  testIdPrefix?: string
  className?: string
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0'] as const

export function NumberPad({
  value,
  onChange,
  maxLength = 8,
  testIdPrefix = 'numpad',
  className,
}: NumberPadProps) {
  const pressDigit = (d: string) => {
    if (value.length >= maxLength) return
    onChange(`${value}${d}`)
  }

  const backspace = () => {
    if (!value.length) return
    onChange(value.slice(0, -1))
  }

  return (
    <div className={cn('grid w-full max-w-xs grid-cols-3 gap-2.5', className)}>
      {DIGITS.map((d, idx) => {
        if (d === '') {
          return <div key={`empty-${idx}`} aria-hidden="true" />
        }
        return (
          <button
            key={d}
            type="button"
            data-testid={`${testIdPrefix}-${d}`}
            onClick={() => pressDigit(d)}
            className="sm-key sm-tabular flex min-h-16 min-w-16 items-center justify-center rounded-2xl text-3xl font-bold text-ink [@media(max-height:700px)]:min-h-12"
          >
            {d}
          </button>
        )
      })}
      <button
        type="button"
        data-testid={`${testIdPrefix}-backspace`}
        aria-label="Backspace"
        onClick={backspace}
        className="sm-ghost flex min-h-16 min-w-16 items-center justify-center rounded-2xl text-ink [@media(max-height:700px)]:min-h-12"
      >
        <Delete className="size-7" strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  )
}
