import type { CSSProperties, ReactNode } from 'react'
import { Check, CircleAlert, QrCode, Upload } from 'lucide-react'
import { CountUp } from './Motion'
import { rupees, useInView, useLoopingStep, useMotionPaused } from './hooks'

/*
 * Product screens for the landing page. Each one acts out its job once it scrolls into view: beds appear, a
 * walk-in completes their check-in, cash counts up and gets signed, a bank statement is matched row by row.
 * Names and amounts match the live preview so the page tells one story.
 */

const EASE = 'cubic-bezier(0.2, 0.7, 0.2, 1)'
const rise = (on: boolean, delay: number, ms = 520): CSSProperties =>
  on ? { animation: `l-rise ${ms}ms ${EASE} ${delay}ms both` } : { opacity: 0 }

/** White app surface used by every mock screen. */
export function Screen({
  title,
  meta,
  children,
}: {
  title: string
  meta?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="w-full overflow-hidden rounded-[16px] border border-black/[0.05] bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04),0_16px_40px_-16px_rgb(0_0_0/0.18)]">
      <div className="flex items-center justify-between gap-3 border-b border-[#EFEFF1] px-4 py-3">
        <span className="text-[13px] font-semibold text-[#111113]">
          {title}
        </span>
        {meta && (
          <span className="text-[12px] tabular-nums text-[#8A8A90]">
            {meta}
          </span>
        )}
      </div>
      {children}
    </div>
  )
}

function LiveDot({ tone = 'bg-[#3B7DF0]' }: { tone?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`l-live size-1.5 rounded-full ${tone}`}
    />
  )
}

const BEDS: {
  code: string
  who: string
  state: 'occupied' | 'vacant' | 'notice' | 'due'
  note: string
}[] = [
  { code: '101-A', who: 'Anika Rao', state: 'occupied', note: 'Paid' },
  { code: '101-B', who: 'Available', state: 'vacant', note: 'Share QR' },
  { code: '102-A', who: 'Kiran Das', state: 'occupied', note: 'Paid' },
  { code: '102-B', who: 'Meera Iyer', state: 'notice', note: 'Leaves 12 Dec' },
  { code: '103-A', who: 'Sneha Patel', state: 'occupied', note: 'Paid' },
  { code: '103-B', who: 'Rahul Verma', state: 'due', note: '₹9,500 due' },
]

const BED_STYLE = {
  occupied: { tile: 'bg-[#F6F6F7]', pill: 'bg-white text-[#5F5F66]' },
  vacant: {
    tile: 'bg-emerald-50 ring-1 ring-emerald-200',
    pill: 'bg-emerald-100 text-emerald-800',
  },
  notice: {
    tile: 'bg-amber-50 ring-1 ring-amber-200',
    pill: 'bg-amber-100 text-amber-800',
  },
  due: { tile: 'bg-[#F6F6F7]', pill: 'bg-amber-100 text-amber-800' },
} as const

/** Bed board: the floor's beds land one by one, then the vacant bed keeps calling for attention. */
export function BedBoardScreen() {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.35 })
  return (
    <div ref={ref} className="w-full">
      <Screen title="Bed board · Floor 1" meta="45 of 48 filled">
        <div className="flex gap-1.5 border-b border-[#EFEFF1] px-4 py-2.5 text-[12px] font-medium">
          <span className="rounded-full bg-[#3B7DF0] px-2.5 py-1 text-white">
            Floor 1
          </span>
          <span className="rounded-full px-2.5 py-1 text-[#8A8A90]">
            Floor 2
          </span>
          <span className="hidden rounded-full px-2.5 py-1 text-[#8A8A90] sm:inline">
            Floor 3
          </span>
          <span className="ml-auto rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800">
            3 vacant
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-3">
          {BEDS.map((bed, i) => {
            const delay = 120 + i * 90
            const vacant = bed.state === 'vacant'
            return (
              <div key={bed.code} style={rise(inView, delay)}>
                <div
                  className={`h-full rounded-xl p-3 ${BED_STYLE[bed.state].tile} ${vacant && inView ? 'l-ring' : ''}`}
                  style={
                    vacant
                      ? ({ '--delay': `${delay + 900}ms` } as CSSProperties)
                      : undefined
                  }
                >
                  <p className="text-[14px] font-bold tabular-nums">
                    {bed.code}
                  </p>
                  <p className="mt-0.5 truncate text-[12px] text-[#5F5F66]">
                    {bed.who}
                  </p>
                  <span
                    className={`mt-2.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${BED_STYLE[bed.state].pill}`}
                  >
                    {bed.note}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </Screen>
    </div>
  )
}

const CHECKIN_STEPS = [
  'Your name and phone',
  'Aadhaar photo uploaded',
  'Emergency contact',
] as const

/** A walk-in completes the QR form on their own phone, step by step, then it goes to the caretaker. On loop. */
export function CheckInPhone() {
  const [ref, inView] = useInView<HTMLDivElement>({
    once: false,
    threshold: 0.45,
  })
  const paused = useMotionPaused()
  const loop = useLoopingStep(inView && !paused, 4, 850, 2600)
  const step = paused ? 4 : loop
  const sent = step === 4
  const ready = step >= 3

  return (
    <div
      ref={ref}
      className="l-bob w-full max-w-[290px]"
      style={{ '--dur': '3.4s' } as CSSProperties}
    >
      <div className="rounded-[26px] bg-[#111113] p-2 shadow-[0_28px_50px_-20px_rgb(0_0_0/0.55)]">
        <div className="overflow-hidden rounded-[18px] bg-white">
          <div className="bg-[#F6F6F7] px-4 pb-4 pt-5">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#8A8A90]">
              <QrCode className="size-3.5" />
              nivasos.in/join/hsr-a
            </p>
            <p className="mt-1.5 text-[17px] font-semibold leading-tight">
              Join HSR Layout, Building A
            </p>
          </div>
          <ol className="space-y-3 px-4 py-4 text-[13px]">
            {CHECKIN_STEPS.map((label, i) => {
              const done = step > i
              const current = step === i
              return (
                <li key={label} className="flex items-center gap-2.5">
                  {done ? (
                    <span
                      key="done"
                      className="inline-flex size-5 items-center justify-center rounded-full bg-emerald-500 text-white"
                      style={{ animation: `l-check 420ms ${EASE} both` }}
                    >
                      <Check className="size-3" strokeWidth={3.5} />
                    </span>
                  ) : (
                    <span
                      key="todo"
                      className={`inline-flex size-5 items-center justify-center rounded-full border-2 ${
                        current ? 'border-[#3B7DF0]' : 'border-[#E4E4E7]'
                      }`}
                    >
                      {current && <LiveDot />}
                    </span>
                  )}
                  <span
                    className={`transition-colors duration-200 ${done ? 'text-[#111113]' : 'text-[#8A8A90]'}`}
                  >
                    {label}
                  </span>
                </li>
              )
            })}
          </ol>
          <div className="px-4 pb-5">
            {sent ? (
              <span
                key="sent"
                className="flex w-full items-center justify-center gap-1.5 rounded-full bg-emerald-500 py-2.5 text-[13px] font-semibold text-white"
                style={{ animation: `l-swap 320ms ${EASE} both` }}
              >
                <Check className="size-3.5" strokeWidth={3} />
                Sent to caretaker
              </span>
            ) : (
              <span
                key="send"
                className={`flex w-full items-center justify-center rounded-full bg-[#3B7DF0] py-2.5 text-[13px] font-semibold text-white transition-opacity duration-200 ${
                  ready ? 'opacity-100' : 'opacity-40'
                }`}
              >
                Send to caretaker
              </span>
            )}
            <p className="mt-2 text-center text-[11px] text-[#8A8A90]">
              Takes about 60 seconds
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

const LEDGER = [
  { who: '103-B · Rahul Verma', amount: '₹9,500', time: '10:42' },
  { who: '102-A · Kiran Das', amount: '₹9,000', time: '11:15' },
] as const

/** Caretaker cash: the balance counts up as payments land, and the last handover gets the owner's stamp. */
export function CashScreen() {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.4 })
  return (
    <div ref={ref} className="w-full">
      <Screen
        title="Ravi · caretaker"
        meta={
          <span className="inline-flex items-center gap-1.5">
            <LiveDot tone="bg-emerald-500" />
            Today
          </span>
        }
      >
        <div className="flex flex-wrap items-end justify-between gap-3 px-4 pb-2 pt-4">
          <div>
            <p className="text-[12px] text-[#8A8A90]">Cash in hand</p>
            <p className="text-[32px] font-semibold leading-none tracking-[-0.02em]">
              <CountUp
                to={18500}
                start={inView}
                duration={1500}
                format={rupees}
              />
            </p>
          </div>
          <span className="rounded-full bg-[#3B7DF0] px-3.5 py-2 text-[12.5px] font-semibold text-white">
            Hand over to owner
          </span>
        </div>
        <ul className="divide-y divide-[#EFEFF1] px-4 pb-1 text-[13px]">
          {LEDGER.map((row, i) => (
            <li
              key={row.who}
              className="flex items-center justify-between py-3"
              style={rise(inView, 250 + i * 220)}
            >
              <span className="font-medium">{row.who}</span>
              <span className="flex items-center gap-3 tabular-nums">
                <span className="text-[#8A8A90]">{row.time}</span>
                <span className="font-semibold">{row.amount}</span>
              </span>
            </li>
          ))}
          <li
            className="relative flex items-center justify-between py-3 text-[#8A8A90]"
            style={rise(inView, 700)}
          >
            <span>Last handover · 26 Nov</span>
            <span className="font-semibold tabular-nums text-emerald-800">
              ₹52,000
            </span>
            <span
              aria-label="Signed by owner"
              className="absolute left-[46%] top-1/2 -mt-3 rounded-md border-2 border-emerald-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] text-emerald-700"
              style={
                inView
                  ? { animation: `l-stamp 560ms ${EASE} 1650ms both` }
                  : { opacity: 0 }
              }
            >
              Signed
            </span>
          </li>
        </ul>
      </Screen>
    </div>
  )
}

const STATEMENT = [
  {
    date: '01 Nov',
    line: 'UPI/ANIKA RAO/rent',
    amount: '₹10,500',
    bed: '101-A',
  },
  { date: '02 Nov', line: 'UPI/KIRAN DAS/nov', amount: '₹9,000', bed: '102-A' },
  {
    date: '03 Nov',
    line: 'UPI/SNEHA P/hostel',
    amount: '₹9,800',
    bed: '103-A',
  },
  { date: '05 Nov', line: 'NEFT/R VERMA', amount: '₹4,000', bed: null },
] as const

/** Bank statement match: the CSV uploads, then a scan line walks the rows and tags each one. On loop. */
export function BankScreen() {
  const [ref, inView] = useInView<HTMLDivElement>({
    once: false,
    threshold: 0.45,
  })
  const paused = useMotionPaused()
  const rows = STATEMENT.length
  const loop = useLoopingStep(inView && !paused, rows + 1, 700, 3200)
  const step = paused ? rows + 1 : loop
  const resolved = Math.max(0, step - 1)
  const scanning = step >= 1 && resolved < rows
  const done = resolved === rows

  return (
    <div ref={ref} className="w-full">
      <Screen title="November statement" meta="46 rows">
        <div className="border-b border-[#EFEFF1] px-4 py-2.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="flex items-center gap-1.5 font-medium text-[#5F5F66]">
              <Upload className="size-3.5" />
              hdfc-nov.csv
            </span>
            <span className="text-[#8A8A90]">
              {step === 0 ? 'Uploading…' : 'Uploaded'}
            </span>
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-[#EFEFF1]">
            <div
              key={step === 0 ? 'uploading' : 'uploaded'}
              className="h-full origin-left rounded-full bg-[#3B7DF0]"
              style={
                step === 0 && inView
                  ? { animation: 'l-fill 650ms ease-out both' }
                  : undefined
              }
            />
          </div>
        </div>
        <ul className="divide-y divide-[#EFEFF1] text-[12.5px]">
          {STATEMENT.map((row, i) => {
            const isResolved = i < resolved
            const isScanning = scanning && i === resolved
            return (
              <li
                key={row.line}
                className={`grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 transition-colors duration-200 ${
                  isScanning ? 'bg-[#3B7DF0]/[0.07]' : ''
                }`}
              >
                <span className="tabular-nums text-[#8A8A90]">{row.date}</span>
                <span className="min-w-0">
                  <span className="block truncate font-medium">{row.line}</span>
                  <span className="tabular-nums text-[#8A8A90]">
                    {row.amount}
                  </span>
                </span>
                {!isResolved ? (
                  <span className="inline-flex h-5 w-14 items-center justify-end">
                    {isScanning && <LiveDot />}
                  </span>
                ) : row.bed ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800"
                    style={{ animation: `l-check 380ms ${EASE} both` }}
                  >
                    <Check className="size-3" strokeWidth={3} />
                    {row.bed}
                  </span>
                ) : (
                  <span
                    className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                    style={{ animation: `l-check 380ms ${EASE} both` }}
                  >
                    <CircleAlert className="size-3" strokeWidth={2.5} />
                    Review
                  </span>
                )}
              </li>
            )
          })}
        </ul>
        <div className="flex h-[46px] items-center justify-between border-t border-[#EFEFF1] bg-[#F6F6F7] px-4 text-[12.5px]">
          {done ? (
            <span
              key="done"
              className="font-semibold tabular-nums"
              style={{ animation: `l-swap 300ms ${EASE} both` }}
            >
              44 matched · 2 to review
            </span>
          ) : (
            <span key="busy" className="flex items-center gap-2 text-[#5F5F66]">
              <LiveDot />
              Matching against rent dues…
            </span>
          )}
          <span className="tabular-nums text-[#8A8A90]">
            {resolved}/{rows} shown
          </span>
        </div>
      </Screen>
    </div>
  )
}

/** The small screen shown inside an open "why choose" card. */
export function WhyScreen({ index }: { index: number }) {
  if (index === 0) {
    return (
      <Screen title="This month" meta="HSR Layout · A">
        <div className="grid grid-cols-3 gap-2 p-3">
          {[
            { k: 'Collected', v: '₹4.82L' },
            { k: 'Occupied', v: '94%' },
            { k: 'Cash missing', v: '₹0' },
          ].map((x, i) => (
            <div
              key={x.k}
              className="rounded-xl bg-[#F6F6F7] p-2.5"
              style={rise(true, 140 + i * 70, 420)}
            >
              <p className="text-[11px] text-[#8A8A90]">{x.k}</p>
              <p className="mt-0.5 text-[16px] font-bold tabular-nums">{x.v}</p>
            </div>
          ))}
        </div>
      </Screen>
    )
  }
  if (index === 1) {
    return (
      <Screen title="Today at the gate" meta="Ravi">
        <ul className="divide-y divide-[#EFEFF1] text-[12.5px]">
          <li
            className="flex items-center justify-between px-4 py-3"
            style={rise(true, 140, 420)}
          >
            <span className="font-medium">2 QR check-ins waiting</span>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
              Review
            </span>
          </li>
          <li
            className="flex items-center justify-between px-4 py-3"
            style={rise(true, 220, 420)}
          >
            <span className="font-medium">Cash in hand</span>
            <span className="font-bold tabular-nums">₹18,500</span>
          </li>
        </ul>
      </Screen>
    )
  }
  if (index === 2) {
    return (
      <Screen title="Rent receipt · November" meta="101-A">
        <div
          className="flex items-center justify-between px-4 py-3 text-[12.5px]"
          style={rise(true, 140, 420)}
        >
          <span className="font-medium">Anika Rao</span>
          <span className="font-bold tabular-nums">₹10,500</span>
        </div>
        <div
          className="flex items-center justify-between border-t border-[#EFEFF1] px-4 py-3 text-[12px]"
          style={rise(true, 220, 420)}
        >
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
            Paid · UPI
          </span>
          <span className="font-medium text-[#3B7DF0]">Share on WhatsApp</span>
        </div>
      </Screen>
    )
  }
  return (
    <Screen title="Your buildings" meta="3">
      <ul className="divide-y divide-[#EFEFF1] text-[12.5px]">
        {[
          { b: 'HSR Layout · A', o: '45 / 48' },
          { b: 'Koramangala · B', o: '30 / 32' },
          { b: 'BTM Layout · C', o: '22 / 24' },
        ].map((x, i) => (
          <li
            key={x.b}
            className="flex items-center justify-between px-4 py-2.5"
            style={rise(true, 140 + i * 70, 420)}
          >
            <span className="font-medium">{x.b}</span>
            <span className="tabular-nums text-[#8A8A90]">{x.o}</span>
          </li>
        ))}
      </ul>
    </Screen>
  )
}
