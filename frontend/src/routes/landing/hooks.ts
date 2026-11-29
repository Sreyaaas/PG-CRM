import { useEffect, useRef, useState, type RefObject } from 'react'

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)'

function readReduced(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.(REDUCED_QUERY).matches === true
}

/** True when the visitor asked the OS for less motion. Animated loops and counters skip straight to the end. */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(readReduced)
  useEffect(() => {
    const mq = window.matchMedia?.(REDUCED_QUERY)
    if (!mq) return
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])
  return reduced
}

/**
 * Whether the element is on screen. `once` keeps it true after the first sighting (entrances); without it the
 * value follows visibility (loops that should pause off screen). Without IntersectionObserver it is always true.
 */
export function useInView<T extends Element>({
  once = true,
  threshold = 0.2,
  rootMargin = '0px 0px -8% 0px',
}: { once?: boolean; threshold?: number; rootMargin?: string } = {}): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null)
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true)
          if (once) io.disconnect()
        } else if (!once) {
          setInView(false)
        }
      },
      { threshold, rootMargin },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [once, threshold, rootMargin])

  return [ref, inView]
}

/**
 * Writes the page scroll to CSS variables on <html> without re-rendering: --sy (pixels scrolled) and --sp
 * (0–1 through the page). Returns whether the page has scrolled past `threshold`, for the floating header.
 */
export function usePageScroll(threshold = 24): boolean {
  const [past, setPast] = useState(false)
  useEffect(() => {
    const root = document.documentElement
    let frame = 0
    const update = () => {
      frame = 0
      const y = window.scrollY
      const max = Math.max(1, root.scrollHeight - window.innerHeight)
      root.style.setProperty('--sy', String(Math.round(y)))
      root.style.setProperty('--sp', (y / max).toFixed(4))
      setPast(y > threshold)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    frame = requestAnimationFrame(update)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      root.style.removeProperty('--sy')
      root.style.removeProperty('--sp')
    }
  }, [threshold])
  return past
}

/**
 * Sets --p on the element: 0 while its top is at the bottom of the viewport, 1 once its top reaches `end`
 * (a fraction of the viewport height). Drives scroll-linked transforms in CSS.
 */
export function useScrollProgress<T extends HTMLElement>(end = 0.35): RefObject<T | null> {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let frame = 0
    const update = () => {
      frame = 0
      const vh = window.innerHeight
      const top = el.getBoundingClientRect().top
      const p = Math.min(1, Math.max(0, (vh - top) / (vh * (1 - end))))
      el.style.setProperty('--p', p.toFixed(3))
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [end])
  return ref
}

/** Sets --mx / --my (−1 to 1) on the element as the pointer moves over it, for gentle depth parallax. */
export function usePointerParallax<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || readReduced() || !window.matchMedia?.('(pointer: fine)').matches) return
    let frame = 0
    let mx = 0
    let my = 0
    const apply = () => {
      frame = 0
      el.style.setProperty('--mx', mx.toFixed(3))
      el.style.setProperty('--my', my.toFixed(3))
    }
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      mx = ((e.clientX - r.left) / r.width) * 2 - 1
      my = ((e.clientY - r.top) / r.height) * 2 - 1
      if (!frame) frame = requestAnimationFrame(apply)
    }
    const onLeave = () => {
      mx = 0
      my = 0
      if (!frame) frame = requestAnimationFrame(apply)
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
    }
  }, [])
  return ref
}

/**
 * A step counter that advances every `interval` ms while `active`, wrapping after `steps` and holding the last
 * step for `hold` ms. Used by the product screens that act out their job (check-in steps, bank row scan).
 */
export function useLoopingStep(active: boolean, steps: number, interval: number, hold: number): number {
  const [step, setStep] = useState(0)
  useEffect(() => {
    if (!active) return
    const delay = step >= steps ? hold : interval
    const t = window.setTimeout(() => setStep((s) => (s >= steps ? 0 : s + 1)), delay)
    return () => window.clearTimeout(t)
  }, [active, step, steps, interval, hold])
  return step
}

/** Indian-grouped rupee amount, e.g. ₹18,500. */
export const rupees = (n: number): string => `₹${n.toLocaleString('en-IN')}`
