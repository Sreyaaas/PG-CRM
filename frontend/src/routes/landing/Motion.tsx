import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { useInView, usePrefersReducedMotion } from './hooks'

/** Rises in from a soft blur the first time it scrolls into view. `delay` staggers siblings. */
export function Reveal({
  children,
  delay = 0,
  y = 20,
  className = '',
}: {
  children: ReactNode
  delay?: number
  y?: number
  className?: string
}) {
  const [ref, inView] = useInView<HTMLDivElement>()
  return (
    <div
      ref={ref}
      className={`l-reveal ${inView ? 'is-in' : ''} ${className}`}
      style={{ '--d': `${delay}ms`, '--y': `${y}px` } as CSSProperties}
    >
      {children}
    </div>
  )
}

/** Counts from 0 to `to` with an ease-out once `start` is true. Tabular figures so the width never jitters. */
export function CountUp({
  to,
  start,
  duration = 1400,
  format = (n) => n.toLocaleString('en-IN'),
}: {
  to: number
  start: boolean
  duration?: number
  format?: (n: number) => string
}) {
  const reduced = usePrefersReducedMotion()
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (!start || reduced) return
    let frame = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration)
      setValue(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [start, reduced, to, duration])

  return (
    <span className="tabular-nums">
      {format(reduced && start ? to : value)}
    </span>
  )
}
