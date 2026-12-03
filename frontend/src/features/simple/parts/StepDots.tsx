import { cn } from '@/lib/utils'

export function StepDots({ total, current }: { total: number; current: number }) {
  return (
    <div aria-hidden="true" className="flex items-center justify-center gap-2 py-1">
      {Array.from({ length: total }, (_, idx) => (
        <span
          key={idx}
          className={cn(
            'h-2.5 rounded-full transition-all',
            idx === current ? 'w-6 bg-brand' : 'w-2.5 bg-line',
          )}
        />
      ))}
    </div>
  )
}
