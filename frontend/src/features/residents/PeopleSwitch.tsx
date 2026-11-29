import { BedDouble, Contact } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

/** Residents / Rooms switch at the top of the People tab: one place to find a person or a bed. */
export function PeopleSwitch({ base, active }: { base: string; active: 'residents' | 'rooms' }) {
  const items = [
    { key: 'residents' as const, label: 'Residents', to: `${base}/residents`, icon: <Contact /> },
    { key: 'rooms' as const, label: 'Rooms', to: `${base}/beds`, icon: <BedDouble /> },
  ]
  return (
    <nav aria-label="People views" className="-mb-1 inline-flex self-start rounded-full bg-surface-2 p-1 print:hidden">
      {items.map((i) => (
        <Link
          key={i.key}
          to={i.to}
          replace
          aria-current={active === i.key ? 'page' : undefined}
          className={cn(
            'inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold transition-colors [&_svg]:size-4',
            active === i.key ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink',
          )}
        >
          {i.icon}
          {i.label}
        </Link>
      ))}
    </nav>
  )
}
