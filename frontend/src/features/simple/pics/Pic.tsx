import { useState } from 'react'
import { cn } from '@/lib/utils'
import { PICTURES, type PicId } from './pictures'

export interface PicProps {
  id: PicId
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
  /** Override accessible label (defaults to the dictionary's English phrase) */
  label?: string
  /**
   * tint: the picture on its own light colour (default).
   * disc: a white circle, for sitting on a coloured tile.
   * bare: no background, for a button that is already a plate.
   */
  variant?: 'tint' | 'disc' | 'bare'
}

const SIZE_CLASSES: Record<NonNullable<PicProps['size']>, { box: string; icon: string; badge: string }> = {
  sm: { box: 'size-10 rounded-full', icon: 'size-5', badge: 'text-[10px] px-1' },
  md: { box: 'size-14 rounded-full', icon: 'size-7', badge: 'text-xs px-1' },
  lg: { box: 'size-16 rounded-full', icon: 'size-9', badge: 'text-xs px-1.5' },
  xl: { box: 'size-20 rounded-full', icon: 'size-10', badge: 'text-sm px-1.5' },
}

// The big picture at the top of a step sits slightly lifted off the page.
const PLAQUE = 'shadow-[var(--sm-lift)]'

const VARIANT_CLASS: Record<NonNullable<PicProps['variant']>, string> = {
  tint: '',
  disc: '!rounded-full shadow-[0_1px_2px_rgb(28_25_23/0.12)]',
  bare: '',
}

export function Pic({ id, size = 'lg', className, label, variant = 'tint' }: PicProps) {
  const spec = PICTURES[id]
  const accessibleName = label ?? spec.label
  const [svgMissing, setSvgMissing] = useState(false)
  const dims = SIZE_CLASSES[size]
  // A plain picture sits on a white disc with a hairline, like the home icons; a meaning colour sits on its own soft tint.
  const plain = variant === 'tint' && spec.bg === 'var(--sm-plate)'
  const Icon = spec.icon
  const colors = {
    backgroundColor: variant === 'tint' ? spec.bg : variant === 'disc' ? 'var(--surface)' : 'transparent',
    color: spec.fg,
  }

  if (!svgMissing) {
    return (
      <span
        className={cn(
          'relative inline-flex shrink-0 items-center justify-center overflow-hidden',
          dims.box,
          VARIANT_CLASS[variant],
          plain && 'border border-[var(--line)]',
          size === 'xl' && variant === 'tint' && PLAQUE,
          className,
        )}
        style={colors}
      >
        <img
          src={`/simple/pics/${id}.svg`}
          alt={accessibleName}
          onError={() => setSvgMissing(true)}
          className="size-full object-contain p-1.5"
        />
      </span>
    )
  }

  return (
    <span
      role="img"
      aria-label={accessibleName}
      className={cn('relative inline-flex shrink-0 items-center justify-center', dims.box, VARIANT_CLASS[variant],
          plain && 'border border-[var(--line)]', size === 'xl' && variant === 'tint' && PLAQUE, className)}
      style={colors}
    >
      <Icon className={dims.icon} strokeWidth={2.5} aria-hidden="true" />
      {spec.badge && (
        <span
          aria-hidden="true"
          className={cn(
            'absolute bottom-[4%] right-[4%] rounded-full bg-[var(--surface)] font-bold shadow-sm leading-tight',
            dims.badge,
          )}
          style={{ color: spec.fg }}
        >
          {spec.badge}
        </span>
      )}
    </span>
  )
}
