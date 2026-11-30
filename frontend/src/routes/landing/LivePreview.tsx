import { useEffect, useState } from 'react'
import { useInView, usePrefersReducedMotion, useScrollProgress } from './hooks'

type PreviewTab = 'Today' | 'Bed Board' | 'Check-ins' | 'Dues & Rent' | 'Cash'

const PREVIEW_TABS: Record<
  PreviewTab,
  {
    badge: string
    kpis: { label: string; value: string; tone?: string }[]
    cards: {
      title: string
      sub: string
      pill: string
      highlight?: 'green' | 'amber'
    }[]
  }
> = {
  Today: {
    badge: '94% occupied',
    kpis: [
      { label: 'Beds Filled', value: '45 / 48' },
      { label: 'On Notice', value: '2', tone: 'text-amber-700' },
      { label: 'Pending Dues', value: '₹18,500' },
    ],
    cards: [
      {
        title: '2 QR check-ins waiting',
        sub: 'Tap to review & assign beds',
        pill: 'Review',
        highlight: 'amber',
      },
      {
        title: '101-B · Available now',
        sub: 'Floor 1 · ₹10,500/mo',
        pill: 'Vacant',
        highlight: 'green',
      },
    ],
  },
  'Bed Board': {
    badge: '94% occupied',
    kpis: [
      { label: 'Total Beds', value: '48' },
      { label: 'Vacant', value: '3', tone: 'text-emerald-700' },
      { label: 'Collected', value: '₹4.82L' },
    ],
    cards: [
      {
        title: '101-A · Anika Rao',
        sub: '₹10,500/mo · Bank statement matched',
        pill: 'Occupied',
      },
      {
        title: '101-B · Available',
        sub: 'Tap to share QR join link',
        pill: 'Vacant',
        highlight: 'green',
      },
    ],
  },
  'Check-ins': {
    badge: '2 pending',
    kpis: [
      { label: 'Pending', value: '2', tone: 'text-amber-700' },
      { label: 'Approved', value: '14' },
      { label: 'Avg. Time', value: '60s' },
    ],
    cards: [
      {
        title: 'Vikram Sharma',
        sub: 'Aadhaar uploaded · /join/hsr-a',
        pill: 'Approve',
        highlight: 'amber',
      },
      {
        title: 'Sneha Patel',
        sub: 'ID & emergency contact ready',
        pill: 'Approve',
        highlight: 'green',
      },
    ],
  },
  'Dues & Rent': {
    badge: '96% collected',
    kpis: [
      { label: 'Collected', value: '₹4.82L', tone: 'text-emerald-700' },
      { label: 'Pending', value: '₹18,500' },
      { label: 'Overdue', value: '1', tone: 'text-amber-700' },
    ],
    cards: [
      {
        title: '103-B · Rahul Verma',
        sub: '₹9,500 due · 3 days overdue',
        pill: 'Remind',
        highlight: 'amber',
      },
      {
        title: '101-A · Anika Rao',
        sub: '₹10,500 paid · UPI verified',
        pill: 'Paid',
        highlight: 'green',
      },
    ],
  },
  Cash: {
    badge: 'All signed',
    kpis: [
      { label: 'Cash in Hand', value: '₹18,500' },
      { label: 'Handed Over', value: '₹52,000', tone: 'text-emerald-700' },
      { label: 'Missing', value: '₹0' },
    ],
    cards: [
      {
        title: 'Ravi (Caretaker)',
        sub: '2 cash payments logged today',
        pill: '₹18,500',
      },
      {
        title: 'Last Handover',
        sub: 'Signed off by owner · 26 Nov',
        pill: 'Verified',
        highlight: 'green',
      },
    ],
  },
}

const TABS = Object.keys(PREVIEW_TABS) as PreviewTab[]
const DWELL_MS = 3800
const EASE = 'cubic-bezier(0.2, 0.7, 0.2, 1)'

/**
 * The live app window. It tilts up from the page as it scrolls in (a CSS view timeline, with useScrollProgress
 * as the fallback), then plays a tour of its tabs (a fill line under the active tab shows the timer) until the
 * visitor picks a tab or the tour has shown every tab once.
 */
export function LivePreview() {
  const tiltRef = useScrollProgress<HTMLDivElement>(0.3)
  const [viewRef, inView] = useInView<HTMLDivElement>({
    once: false,
    threshold: 0.5,
  })
  const reduced = usePrefersReducedMotion()
  const [active, setActive] = useState<PreviewTab>('Today')
  const [touched, setTouched] = useState(false)
  const [toured, setToured] = useState(false)
  const touring = inView && !touched && !toured && !reduced

  // One pass through the tabs, back to the first, then it stops. Picking a tab stops it at once.
  useEffect(() => {
    if (!touring) return
    const t = window.setTimeout(() => {
      const next = TABS.indexOf(active) + 1
      if (next >= TABS.length) {
        setActive(TABS[0])
        setToured(true)
      } else {
        setActive(TABS[next])
      }
    }, DWELL_MS)
    return () => window.clearTimeout(t)
  }, [touring, active])

  const pick = (tab: PreviewTab) => {
    setActive(tab)
    setTouched(true)
  }

  const data = PREVIEW_TABS[active]

  return (
    <div ref={tiltRef} style={{ perspective: '1600px' }}>
      <div
        ref={viewRef}
        className="l-tilt overflow-hidden rounded-[24px] border border-black/[0.05] bg-white shadow-[0_40px_80px_-30px_rgb(0_0_0/0.3)] will-change-transform"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#EFEFF1] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <img
              src="/favicon.svg"
              alt=""
              className="size-5 shrink-0 rounded"
            />
            <span className="truncate text-[13px] font-semibold">
              <span className="hidden sm:inline">Nivas OS — </span>HSR Layout
              Building A
            </span>
          </div>
          <span
            key={data.badge}
            className="shrink-0 whitespace-nowrap rounded-full bg-[#F1F1F2] px-2.5 py-0.5 text-[11.5px] font-semibold tabular-nums text-[#5F5F66]"
            style={{ animation: `l-swap 300ms ${EASE} both` }}
          >
            {data.badge}
          </span>
        </div>

        <div className="flex gap-1.5 overflow-x-auto border-b border-[#EFEFF1] px-3.5 py-2 sm:hidden">
          {TABS.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={active === item}
              onClick={() => pick(item)}
              className={`relative shrink-0 overflow-hidden rounded-full px-3 py-1 text-[12px] transition-colors duration-200 ${
                active === item
                  ? 'bg-[#3B7DF0] font-semibold text-white'
                  : 'bg-[#F1F1F2] font-medium text-[#5F5F66]'
              }`}
            >
              {item}
              {touring && active === item && (
                <span
                  key={active}
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-white/70"
                  style={{ animation: `l-fill ${DWELL_MS}ms linear both` }}
                />
              )}
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-[165px_minmax(0,1fr)]">
          <aside className="hidden border-r border-[#EFEFF1] p-3 text-[13px] sm:block">
            <div className="space-y-1">
              {TABS.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={active === item}
                  onClick={() => pick(item)}
                  className={`relative w-full overflow-hidden rounded-lg px-3 py-1.5 text-left transition-colors duration-200 ${
                    active === item
                      ? 'bg-[#3B7DF0] font-semibold text-white'
                      : 'font-medium text-[#5F5F66] hover:bg-[#F1F1F2] hover:text-[#111113]'
                  }`}
                >
                  {item}
                  {touring && active === item && (
                    <span
                      key={active}
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-white/60"
                      style={{ animation: `l-fill ${DWELL_MS}ms linear both` }}
                    />
                  )}
                </button>
              ))}
            </div>
            <p className="mt-4 px-3 text-[11px] leading-snug text-[#8A8A90]">
              {touring
                ? 'Playing a quick tour. Tap any tab to explore.'
                : 'Tap any tab to explore.'}
            </p>
          </aside>

          <div key={active} className="p-3.5 sm:p-5">
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {data.kpis.map((kpi, i) => (
                <div
                  key={kpi.label}
                  className="rounded-xl bg-[#F6F6F7] p-2.5 sm:p-3"
                  style={{ animation: `l-swap 360ms ${EASE} ${i * 50}ms both` }}
                >
                  <p className="text-[11px] font-medium text-[#8A8A90] sm:text-[12px]">
                    {kpi.label}
                  </p>
                  <p
                    className={`mt-0.5 text-[18px] font-bold tabular-nums sm:text-[22px] ${kpi.tone ?? ''}`}
                  >
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {data.cards.map((card, i) => (
                <div
                  key={card.title}
                  style={{
                    animation: `l-swap 360ms ${EASE} ${150 + i * 60}ms both`,
                  }}
                  className={
                    card.highlight === 'green'
                      ? 'rounded-xl border border-emerald-200 bg-emerald-50/50 p-3'
                      : card.highlight === 'amber'
                        ? 'rounded-xl border border-amber-200 bg-amber-50/50 p-3'
                        : 'rounded-xl border border-[#E7E7EA] p-3'
                  }
                >
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="font-bold tabular-nums">{card.title}</span>
                    <span
                      className={
                        card.highlight === 'green'
                          ? 'rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800'
                          : card.highlight === 'amber'
                            ? 'rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800'
                            : 'rounded-full bg-[#F1F1F2] px-2 py-0.5 text-[11px] font-semibold tabular-nums'
                      }
                    >
                      {card.pill}
                    </span>
                  </div>
                  <p
                    className={
                      card.highlight === 'green'
                        ? 'mt-1 text-[12px] text-emerald-800'
                        : card.highlight === 'amber'
                          ? 'mt-1 text-[12px] text-amber-800'
                          : 'mt-1 text-[12px] text-[#8A8A90]'
                    }
                  >
                    {card.sub}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
