import { useState } from 'react'
import { cn } from '@/lib/utils'
import { PICTURES, type PicId } from './pictures'

export interface PicProps {
  id: PicId
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
  /** Override accessible label (defaults to the dictionary's English phrase) */
  label?: string
}

const SIZE_CLASSES: Record<NonNullable<PicProps['size']>, { box: string; icon: string; badge: string }> = {
  sm: { box: 'size-10 rounded-xl', icon: 'size-5', badge: 'text-[10px] px-1' },
  md: { box: 'size-14 rounded-2xl', icon: 'size-7', badge: 'text-xs px-1' },
  lg: { box: 'size-16 rounded-2xl', icon: 'size-9', badge: 'text-xs px-1.5' },
  xl: { box: 'size-24 rounded-3xl', icon: 'size-12', badge: 'text-sm px-1.5' },
}

export function Pic({ id, size = 'lg', className, label }: PicProps) {
  const spec = PICTURES[id]
  const accessibleName = label ?? spec.label
  const [svgMissing, setSvgMissing] = useState(false)
  const dims = SIZE_CLASSES[size]
  const Icon = spec.icon

  if (!svgMissing) {
    return (
      <span
        className={cn('relative inline-flex shrink-0 items-center justify-center overflow-hidden', dims.box, className)}
        style={{ backgroundColor: spec.bg, color: spec.fg }}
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
      className={cn('relative inline-flex shrink-0 items-center justify-center', dims.box, className)}
      style={{ backgroundColor: spec.bg, color: spec.fg }}
    >
      <Icon className={dims.icon} strokeWidth={2.25} aria-hidden="true" />
      {spec.badge && (
        <span
          aria-hidden="true"
          className={cn(
            'absolute -bottom-0.5 -right-0.5 rounded-full bg-white font-extrabold leading-tight shadow-sm',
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
