import { useState, type CSSProperties, type ReactNode } from 'react'
import {
  ArrowUpRight,
  Banknote,
  Building2,
  Check,
  ChevronDown,
  ListChecks,
  Pause,
  Play,
  QrCode,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import { RoleRedirect } from './ProtectedRoutes'
import { LivePreview } from './landing/LivePreview'
import { Reveal } from './landing/Motion'
import {
  MotionPausedContext,
  useInView,
  usePageScroll,
  usePointerParallax,
  usePrefersReducedMotion,
} from './landing/hooks'
import {
  BankScreen,
  BedBoardScreen,
  CashScreen,
  CheckInPhone,
  WhyScreen,
} from './landing/mocks'

/*
 * Landing page, modelled on a "rounded cards on a soft grey page" SaaS reference: a sky-and-hills hero card
 * tinted blue with white type, a live app window, four "why choose" cards, large two-sided feature cards whose
 * product screens act out their job, a sky banner and a white footer sheet. Neutral greys plus one blue accent.
 *
 * Motion carries meaning: words settle into the headline, clouds drift and the hills sit deeper than the text
 * (scroll and pointer parallax), live events float over the hero, the preview tours its tabs, beds land, a
 * walk-in checks in, cash counts up and gets signed, bank rows get matched. Under prefers-reduced-motion every
 * effect lands on its final state (see hooks.ts and the global rule in index.css).
 */
const INK = 'text-[#111113]'
const MUTED = 'text-[#5F5F66]'
const SUBTLE = 'text-[#8A8A90]'
const INSET = 'bg-[#F5F5F6]'
const EASE = 'cubic-bezier(0.2, 0.7, 0.2, 1)'
const PRESS =
  'transition-[background-color,color,transform,box-shadow] duration-150 ease-out active:scale-[0.97]'
const BTN_BLUE = `group inline-flex items-center gap-2 rounded-full border border-white/30 bg-[#3B7DF0] font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_10px_24px_-8px_rgb(59_125_240/0.75)] hover:bg-[#2F6FE4] hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_14px_30px_-8px_rgb(59_125_240/0.85)] ${PRESS}`
const BTN_GLASS = `inline-flex items-center gap-2 rounded-full border border-white/45 bg-white/20 font-medium text-white backdrop-blur-md hover:bg-white/30 ${PRESS}`
const H2 =
  'text-[32px] font-medium leading-[1.12] tracking-[-0.03em] text-[#111113] sm:text-[44px]'
const enter = (delay: number, ms = 800, name = 'l-rise'): CSSProperties => ({
  animation: `${name} ${ms}ms ${EASE} ${delay}ms both`,
})

const WHY = [
  {
    title: 'Built for Owners',
    icon: ShieldCheck,
    desc: 'Track real-time occupancy, match bank statements, approve discounts, and see every rupee handed over.',
  },
  {
    title: 'Easy for Caretakers',
    icon: UserCheck,
    desc: 'Log cash on the spot, check vacant beds floor-by-floor, and approve walk-in QR check-ins from any phone.',
  },
  {
    title: 'No App for Residents',
    icon: Smartphone,
    desc: 'Residents scan your building’s QR poster in their phone browser and receive WhatsApp-ready rent receipts.',
  },
  {
    title: 'Ready for Many Buildings',
    icon: Building2,
    desc: 'Switch between properties in one tap while keeping each building’s rent rules, deposits, and staff isolated.',
  },
] as const

const COMPARISON = [
  {
    topic: 'Walk-in KYC',
    before: 'Aadhaar photos lost in WhatsApp chats',
    after: 'Verified KYC & emergency contact tied to the bed',
  },
  {
    topic: 'Cash collection',
    before: 'Paper notebooks & unverified cash balances',
    after: 'Timestamped cash log + owner handover sign-off',
  },
  {
    topic: 'UPI verification',
    before: 'Scrolling screenshots & bank apps manually',
    after: 'Bank statement upload matches payments in seconds',
  },
  {
    topic: 'Move-outs & deposits',
    before: 'Forgotten notice dates & deposit arguments',
    after: '14-day vacate alerts & instant settlement receipt',
  },
] as const

const FAQS = [
  {
    q: 'Do my tenants need to download an app?',
    a: 'No. Residents simply scan your building’s QR poster in their phone browser to submit their onboarding details and receive WhatsApp-ready rent and settlement receipts.',
  },
  {
    q: 'How does Nivas OS prevent cash leaks or silent edits?',
    a: 'Rent invoices, payments, and cash logs cannot be silently deleted. Discount requests require owner approval, and caretaker cash stays tracked until handed over.',
  },
  {
    q: 'Can I manage multiple PG buildings and caretakers?',
    a: 'Yes. Owners can add multiple buildings with separate rent due days, deposit rules, and UPI IDs, and assign caretakers strictly to their specific buildings.',
  },
  {
    q: 'Is resident KYC data protected under Indian law?',
    a: 'Yes. Nivas OS follows India’s DPDP Act, 2023—every PG’s data is kept strictly separate, and public QR or receipt links never show phone numbers or KYC documents.',
  },
] as const

// Live events that float over the hero hills. Same people and amounts as the product screens below.
const HERO_EVENTS = [
  {
    icon: QrCode,
    title: 'Vikram checked in at the gate',
    sub: 'HSR Layout · just now',
    pos: 'left-[5%] bottom-[24%]',
    depth: 18,
    bob: 3.6,
    delay: 1100,
    live: true,
  },
  {
    icon: Banknote,
    title: '₹9,500 cash logged',
    sub: '103-B · by Ravi',
    pos: 'right-[5%] bottom-[38%]',
    depth: 26,
    bob: 4.2,
    delay: 1350,
    live: false,
  },
  {
    icon: ListChecks,
    title: '44 UPI payments matched',
    sub: 'November statement',
    pos: 'right-[22%] bottom-[9%]',
    depth: 12,
    bob: 3.2,
    delay: 1600,
    live: false,
  },
] as const

const CLOUDS = [
  { top: '6%', w: 460, h: 120, dur: 110, delay: -20, o: 0.5 },
  { top: '20%', w: 300, h: 84, dur: 80, delay: -55, o: 0.4 },
  { top: '2%', w: 560, h: 140, dur: 140, delay: -95, o: 0.32 },
  { top: '30%', w: 240, h: 70, dur: 70, delay: -30, o: 0.35 },
] as const

function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (window.navigator as { standalone?: boolean }).standalone === true
  )
}

/** Small label above a section heading: a blue tick and a few words. */
function Eyebrow({
  children,
  light = false,
}: {
  children: ReactNode
  light?: boolean
}) {
  return (
    <p
      className={`flex items-center gap-2 text-[13px] font-medium ${light ? 'text-white/90' : INK}`}
    >
      <span
        aria-hidden="true"
        className={`h-4 w-1 rounded-full ${light ? 'bg-white/80' : 'bg-[#3B7DF0]'}`}
      />
      {children}
    </p>
  )
}

/** Soft white clouds drifting across a sky card. Each is three blurred blobs. */
function Clouds() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div
        style={{
          transform:
            'translate3d(calc(var(--mx, 0) * -10px), calc(var(--my, 0) * -6px), 0)',
        }}
      >
        {CLOUDS.map((c, i) => (
          <div
            key={i}
            className="l-drift absolute left-0"
            style={
              {
                top: c.top,
                width: c.w,
                height: c.h,
                opacity: c.o,
                filter: 'blur(18px)',
                '--dur': `${c.dur}s`,
                '--delay': `${c.delay}s`,
              } as CSSProperties
            }
          >
            <span className="absolute bottom-0 left-0 h-[70%] w-[55%] rounded-full bg-white" />
            <span className="absolute bottom-0 left-[28%] h-full w-[45%] rounded-full bg-white" />
            <span className="absolute bottom-0 right-0 h-[60%] w-[45%] rounded-full bg-white" />
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Blue-sky meadow art (public/landing): the hero has one rounded hill with marigolds, the closing banner a
 * meadow valley. An <img>, not a CSS background, so the browser finds it early: the hero copy is the LCP
 * candidate and gets fetchpriority=high; the banner loads lazily. A multiply tint over the sky only (soft-edged,
 * so the grass and marigolds keep their colour) plus a blurred patch behind the copy deepens the sky so white
 * text keeps its contrast. In the hero, `translate` follows the scroll (.l-sky in index.css) and `transform`
 * follows the pointer. No zoom and no will-change on that layer: both made Chrome draw the art soft.
 */
function SkyArt({ hero = false }: { hero?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute -inset-x-4 -bottom-4 top-0 ${hero ? 'l-sky' : ''}`}
      style={
        hero
          ? { transform: 'translate3d(calc(var(--mx, 0) * -8px), 0, 0)' }
          : undefined
      }
    >
      <img
        src={hero ? '/landing/hero.jpg' : '/landing/banner.jpg'}
        alt=""
        width={2000}
        height={hero ? 1116 : 848}
        fetchPriority={hero ? 'high' : undefined}
        loading={hero ? undefined : 'lazy'}
        decoding="async"
        className="size-full object-cover object-bottom"
      />
      {/* Fixed height, not a percentage: it must clear the centred copy at every width (the text wraps taller on
          phones) while stopping above most of the grass. */}
      <div className="absolute -inset-x-10 -top-10 h-[460px] bg-[#2F6FE4] opacity-40 mix-blend-multiply blur-2xl" />
      {/* Deeper blue just behind the centred copy (one blurred patch of flat colour): with the tint above,
          white text measures at least 5.2:1 for the headline and 4.6:1 for the 90% paragraph on the brightest
          sky pixels. */}
      <div className="absolute left-1/2 top-[6%] h-[58%] w-[72%] -translate-x-1/2 rounded-full bg-[#2F6FE4] opacity-55 mix-blend-multiply blur-3xl" />
    </div>
  )
}

/** Large white card: copy and a button on one side, a product screen on a grey inset on the other. */
function FeatureCard({
  title,
  body,
  points,
  flip = false,
  children,
}: {
  title: string
  body: string
  points: string[]
  flip?: boolean
  children: ReactNode
}) {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.12 })
  return (
    <div
      ref={ref}
      className={`l-reveal ${inView ? 'is-in' : ''} grid gap-2 rounded-[32px] bg-white p-2 sm:p-2.5 lg:grid-cols-2`}
    >
      <div
        className={`flex flex-col justify-center px-5 py-8 sm:px-10 sm:py-12 ${flip ? 'lg:order-2' : ''}`}
      >
        <h3
          className={`text-[26px] font-medium leading-[1.15] tracking-[-0.025em] sm:text-[30px] ${INK}`}
        >
          {title}
        </h3>
        <p className={`mt-3 max-w-md text-[15px] leading-relaxed ${MUTED}`}>
          {body}
        </p>
        <ul className={`mt-6 space-y-3 text-[15px] ${INK}`}>
          {points.map((pt, i) => (
            <li
              key={pt}
              className="flex items-center gap-3"
              style={inView ? enter(250 + i * 110, 600) : { opacity: 0 }}
            >
              <Check
                className="size-[18px] shrink-0 text-[#3B7DF0]"
                strokeWidth={3}
              />
              {pt}
            </li>
          ))}
        </ul>
        <div className="mt-8">
          <Link to="/signup" className={`${BTN_BLUE} px-6 py-2.5 text-[14px]`}>
            Get Started
          </Link>
        </div>
      </div>
      <div
        className={`flex items-center justify-center overflow-hidden rounded-[24px] ${INSET} p-4 sm:p-8 lg:min-h-[460px] ${flip ? 'lg:order-1' : ''}`}
      >
        {children}
      </div>
    </div>
  )
}

/** One before/after row: the old way gets struck through, then the new way lands with a check. */
function CompareRow({
  topic,
  before,
  after,
}: {
  topic: string
  before: string
  after: string
}) {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.6 })
  return (
    <div
      ref={ref}
      className="grid gap-2 border-t border-dashed border-[#E4E4E7] py-5 first:border-t-0 sm:grid-cols-[200px_minmax(0,1fr)_minmax(0,1fr)] sm:items-center sm:gap-6 sm:first:border-t"
    >
      <span className="text-[15.5px] font-medium">{topic}</span>
      <span className={`text-[14.5px] ${SUBTLE}`}>
        <span className="font-medium sm:hidden">Before: </span>
        <span
          className={`line-through decoration-[1.5px] transition-[text-decoration-color] delay-200 duration-700 ease-out ${
            inView ? 'decoration-[#A1A1AA]' : 'decoration-transparent'
          }`}
        >
          {before}
        </span>
      </span>
      <span className="flex items-start gap-3 text-[14.5px] sm:items-center">
        <span
          className="mt-0.5 inline-flex sm:mt-0"
          style={inView ? enter(650, 420, 'l-check') : { opacity: 0 }}
        >
          <Check
            className="size-[18px] shrink-0 text-[#3B7DF0]"
            strokeWidth={3}
          />
        </span>
        <span style={inView ? enter(700, 600) : { opacity: 0 }}>{after}</span>
      </span>
    </div>
  )
}

export function LandingPage() {
  const { session } = useAuth()
  const scrolled = usePageScroll()
  const heroRef = usePointerParallax<HTMLElement>()
  const reduced = usePrefersReducedMotion()
  const [whyRef, whyInView] = useInView<HTMLDivElement>({ threshold: 0.15 })
  const [wordmarkRef, wordmarkInView] = useInView<HTMLParagraphElement>({
    threshold: 0.1,
    rootMargin: '0px',
  })
  const [activeWhy, setActiveWhy] = useState(0)
  const [motionPaused, setMotionPaused] = useState(false)

  if (session) {
    return <RoleRedirect />
  }

  if (isStandalonePwa()) {
    return <Navigate to="/login" replace />
  }

  // Headline: the app icon springs in above it, then each word settles in from a blur.
  const headline: (string | 'BR')[] = [
    'The',
    'Calm',
    'Way',
    'to',
    'BR',
    'Run',
    'Your',
    'PG',
  ]
  let wordIndex = 0

  return (
    <MotionPausedContext value={motionPaused}>
      <div
        id="top"
        data-motion={motionPaused ? 'paused' : 'running'}
        className={`l-root min-h-dvh bg-[#F1F1F2] font-display ${INK} antialiased selection:bg-[#3B7DF0]/25`}
      >
        {/* Reading progress: a CSS scroll timeline where supported, --sp from usePageScroll otherwise */}
        <div
          aria-hidden="true"
          className="l-progress pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px] bg-[#3B7DF0]"
        />

        {/* Top bar: full width at the top, then it tucks into a floating frosted pill */}
        <div className="sticky top-0 z-50 px-3 pt-2 sm:pt-3">
          <header
            className={`mx-auto flex h-14 items-center justify-between gap-4 rounded-full transition-[max-width,background-color,box-shadow,padding] duration-300 ease-out ${
              scrolled
                ? 'max-w-4xl bg-white/75 pl-4 pr-2 shadow-[0_1px_2px_rgb(0_0_0/0.05),0_12px_32px_-12px_rgb(0_0_0/0.18)] backdrop-blur-xl'
                : 'max-w-6xl bg-transparent px-2 sm:px-4'
            }`}
          >
            <Link to="/" className="flex items-center gap-2">
              <img
                src="/favicon.svg"
                alt="Nivas OS"
                className="size-7 rounded-lg"
              />
              <span className="text-[18px] font-semibold tracking-[-0.01em]">
                Nivas OS
              </span>
            </Link>

            <nav
              className={`hidden items-center gap-0.5 rounded-full p-1 text-[13.5px] font-medium transition-colors duration-300 md:flex ${
                scrolled ? 'bg-transparent' : 'bg-[#E4E4E7]'
              }`}
            >
              <a
                href="#top"
                className="rounded-full bg-white px-4 py-1.5 shadow-[0_1px_2px_rgb(0_0_0/0.06)]"
              >
                Home
              </a>
              {[
                { href: '#why', label: 'Why Nivas' },
                { href: '#features', label: 'Features' },
                { href: '#faq', label: 'FAQ' },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-4 py-1.5 ${MUTED} transition-colors duration-150 hover:bg-white/70 hover:text-[#111113]`}
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className={`rounded-full bg-white px-5 py-2 text-[13.5px] font-medium shadow-[0_1px_2px_rgb(0_0_0/0.06)] hover:bg-[#FAFAFA] ${PRESS}`}
              >
                Login
              </Link>
              <Link
                to="/signup"
                className={`${BTN_BLUE} overflow-hidden whitespace-nowrap py-2 text-[13.5px] transition-[max-width,padding,opacity] duration-300 ${
                  scrolled
                    ? 'max-w-[140px] px-4 opacity-100'
                    : 'pointer-events-none max-w-0 border-0 px-0 opacity-0'
                }`}
                tabIndex={scrolled ? 0 : -1}
                aria-hidden={!scrolled}
              >
                Get Started
              </Link>
            </div>
          </header>
        </div>

        {/* Hero card */}
        <div className="px-2 pt-2 sm:px-3">
          <section
            ref={heroRef}
            className="relative mx-auto max-w-[1360px] overflow-hidden rounded-[24px] bg-[#5B8EE6] sm:rounded-[32px]"
          >
            <SkyArt hero />
            <Clouds />

            <div className="l-hero-copy relative mx-auto flex max-w-5xl flex-col items-center px-4 pb-[280px] pt-14 text-center sm:px-6 sm:pb-[380px] sm:pt-16">
              <span
                aria-hidden="true"
                className="mb-6 inline-flex size-14 items-center justify-center rounded-[18px] border border-white/50 bg-white/20 shadow-[0_12px_30px_-10px_rgb(17_17_19/0.45)] backdrop-blur-md sm:size-16 sm:rounded-[20px]"
                style={enter(0, 900, 'l-pop')}
              >
                <img
                  src="/favicon.svg"
                  alt=""
                  className="size-8 rounded-[9px] sm:size-9 sm:rounded-[10px]"
                />
              </span>
              <h1 className="text-[40px] font-medium leading-[1.1] tracking-[-0.035em] text-white sm:text-[64px]">
                {headline.map((token, i) => {
                  if (token === 'BR')
                    return <br key={i} className="hidden sm:block" />
                  const delay = 260 + wordIndex++ * 75
                  return (
                    <span key={i}>
                      <span
                        className="inline-block"
                        style={enter(delay, 900, 'l-word')}
                      >
                        {token}
                      </span>{' '}
                    </span>
                  )
                })}
              </h1>

              <p
                className="mx-auto mt-5 max-w-lg text-[15.5px] leading-relaxed text-white/90 sm:text-[16.5px]"
                style={enter(780)}
              >
                Beds, walk-in check-ins, bank statement matching and caretaker
                cash, in one app built to help your PG stop leaks.
              </p>

              <div
                className="mt-8 flex flex-wrap items-center justify-center gap-3"
                style={enter(900)}
              >
                <Link
                  to="/signup"
                  className={`${BTN_BLUE} py-2.5 pl-6 pr-2.5 text-[14.5px]`}
                >
                  Get Started
                  <span className="inline-flex size-7 items-center justify-center rounded-full bg-white text-[#3B7DF0] transition-transform duration-200 ease-out group-hover:rotate-45">
                    <ArrowUpRight className="size-4" />
                  </span>
                </Link>
                <Link
                  to="/login"
                  className={`${BTN_GLASS} px-6 py-3 text-[14.5px]`}
                >
                  Sign In
                </Link>
              </div>
            </div>

            {/* Live events over the hills (desktop): each floats at its own depth */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 hidden lg:block"
            >
              {HERO_EVENTS.map((ev) => {
                const Icon = ev.icon
                return (
                  <div
                    key={ev.title}
                    className={`absolute ${ev.pos}`}
                    style={{
                      transform: `translate3d(calc(var(--mx, 0) * ${ev.depth}px), calc(var(--my, 0) * ${ev.depth * 0.6}px), 0)`,
                    }}
                  >
                    <div style={enter(ev.delay, 900)}>
                      <div
                        className="l-bob flex items-center gap-3 rounded-2xl border border-white/70 bg-white/75 py-2.5 pl-2.5 pr-4 shadow-[0_18px_40px_-16px_rgb(17_17_19/0.4)] backdrop-blur-xl"
                        style={{ '--dur': `${ev.bob}s` } as CSSProperties}
                      >
                        <span className="inline-flex size-9 items-center justify-center rounded-xl bg-[#3B7DF0]/10 text-[#3B7DF0]">
                          <Icon className="size-[18px]" strokeWidth={2} />
                        </span>
                        <span className="text-left">
                          <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[#111113]">
                            {ev.title}
                            {ev.live && (
                              <span className="l-live size-1.5 rounded-full bg-emerald-500" />
                            )}
                          </span>
                          <span className="block text-[11.5px] text-[#5F5F66]">
                            {ev.sub}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        </div>

        {/* Live app window */}
        <section className="mx-auto max-w-4xl px-4 pt-16 sm:px-6 sm:pt-24 lg:px-8">
          <Reveal>
            <p className={`text-center text-[14px] font-medium ${MUTED}`}>
              A live look at one building
            </p>
          </Reveal>
          <div className="mt-6">
            <LivePreview />
          </div>
        </section>

        {/* Why choose: four cards, the open one shows a product screen */}
        <section
          id="why"
          className="mx-auto max-w-6xl px-4 pt-24 sm:px-6 sm:pt-36 lg:px-8"
        >
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end">
            <Reveal>
              <Eyebrow>Why choose Nivas OS?</Eyebrow>
              <h2 className={`mt-4 ${H2}`}>Made for Real PG Operations</h2>
            </Reveal>
            <Reveal delay={120} className="lg:justify-self-end">
              <p className={`max-w-md text-[15px] leading-relaxed ${MUTED}`}>
                Designed around how Indian PGs actually run, from the gate
                check-in to the final deposit refund.
              </p>
            </Reveal>
          </div>

          <div
            ref={whyRef}
            className="mt-10 flex flex-col gap-3 lg:h-[390px] lg:flex-row"
          >
            {WHY.map((w, i) => {
              const on = activeWhy === i
              const Icon = w.icon
              return (
                <div
                  key={w.title}
                  onMouseEnter={() => setActiveWhy(i)}
                  className={`overflow-hidden rounded-[26px] bg-white p-2 transition-[flex-grow,box-shadow] duration-300 ease-in-out ${
                    on
                      ? 'shadow-[0_18px_40px_-22px_rgb(0_0_0/0.3)] lg:flex-[1.55]'
                      : 'lg:flex-1'
                  }`}
                  style={whyInView ? enter(i * 90, 700) : { opacity: 0 }}
                >
                  {on ? (
                    <div className="anim-fade flex h-full flex-col [animation-delay:120ms] [animation-fill-mode:backwards]">
                      <div
                        className={`flex flex-1 items-center justify-center rounded-[20px] ${INSET} p-4`}
                      >
                        <div className="w-full max-w-[300px]">
                          <WhyScreen index={i} />
                        </div>
                      </div>
                      <div className="px-3 pb-3 pt-4">
                        <h3 className="text-[17px] font-medium tracking-[-0.01em]">
                          {w.title}
                        </h3>
                        <p
                          className={`mt-1 text-[13.5px] leading-relaxed ${MUTED}`}
                        >
                          {w.desc}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveWhy(i)}
                      className="group flex h-full w-full items-center gap-4 rounded-[20px] p-4 text-left lg:flex-col lg:items-start lg:justify-between"
                    >
                      <span className="text-[30px] font-medium leading-none tracking-[-0.03em] text-[#111113]/10 tabular-nums lg:text-[44px]">
                        0{i + 1}.
                      </span>
                      <Icon
                        aria-hidden="true"
                        className="hidden size-24 self-center text-[#111113]/[0.08] transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:scale-105 lg:block"
                        strokeWidth={1}
                      />
                      <span className={`text-[15px] font-medium ${MUTED}`}>
                        {w.title}
                      </span>
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        {/* Features: big two-sided cards whose screens act out the job */}
        <section
          id="features"
          className="mx-auto max-w-6xl px-4 pt-24 sm:px-6 sm:pt-36 lg:px-8"
        >
          <Reveal className="mx-auto flex max-w-2xl flex-col items-center text-center">
            <Eyebrow>Powerful features</Eyebrow>
            <h2 className={`mt-4 ${H2}`}>
              Everything Your PG Needs
              <br className="hidden sm:block" /> to Run Without Leaks
            </h2>
            <p className={`mt-4 max-w-md text-[15px] leading-relaxed ${MUTED}`}>
              Beds, check-ins, cash and bank payments, all in one place your
              whole team can use.
            </p>
          </Reveal>

          <div className="mt-14 space-y-4">
            <FeatureCard
              title="Live Bed Board"
              body="Filter by floor, AC/Non-AC, vacant, or on-notice beds. Tap any vacant bed to copy or open its QR join link."
              points={[
                'See every floor at a glance',
                'Spot vacant and on-notice beds',
                'Share a bed’s QR link',
              ]}
            >
              <BedBoardScreen />
            </FeatureCard>

            <FeatureCard
              flip
              title="60-Second Gate Check-in"
              body="Print one poster per building. Walk-in tenants upload Aadhaar KYC and emergency contacts right in their browser."
              points={[
                'No app for residents',
                'Aadhaar KYC and emergency contact',
                'You approve and assign the bed',
              ]}
            >
              <CheckInPhone />
            </FeatureCard>

            <FeatureCard
              title="Cash Handover"
              body="Payments cannot be quietly deleted. Caretakers log cash on the spot, and every rupee stays in their balance until you collect it."
              points={[
                'Timestamped cash log',
                'Owner-only handover sign-off',
                'Discounts need your approval',
              ]}
            >
              <CashScreen />
            </FeatureCard>

            <FeatureCard
              flip
              title="Bank Statement Match"
              body="Upload your monthly UPI or bank statement CSV to automatically match payments against rent dues and spot mismatches."
              points={[
                'One upload a month',
                'Matches payments against rent dues',
                'Flags mismatches to check',
              ]}
            >
              <BankScreen />
            </FeatureCard>
          </div>
        </section>

        {/* Before vs after */}
        <section className="mx-auto max-w-6xl px-4 pt-24 sm:px-6 sm:pt-36 lg:px-8">
          <Reveal className="mx-auto flex max-w-2xl flex-col items-center text-center">
            <Eyebrow>Why switch</Eyebrow>
            <h2 className={`mt-4 ${H2}`}>
              From WhatsApp &amp; Excel
              <br className="hidden sm:block" /> to One System
            </h2>
          </Reveal>

          <Reveal delay={100}>
            <div className="mt-12 rounded-[32px] bg-white px-5 py-4 sm:px-10 sm:py-6">
              <div
                className={`hidden grid-cols-[200px_minmax(0,1fr)_minmax(0,1fr)] gap-6 py-3 text-[13px] font-medium sm:grid ${SUBTLE}`}
              >
                <span />
                <span>Before</span>
                <span className="text-[#3B7DF0]">With Nivas OS</span>
              </div>
              {COMPARISON.map((row) => (
                <CompareRow key={row.topic} {...row} />
              ))}
            </div>
          </Reveal>
        </section>

        {/* FAQ: native <details> so answers are findable with find-in-page and work without JavaScript. Items are
          independent (not exclusive), the first starts open; .l-faq in index.css animates the height. */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="mx-auto max-w-3xl px-4 pt-24 sm:px-6 sm:pt-36"
        >
          <Reveal className="flex flex-col items-center text-center">
            <Eyebrow>FAQ</Eyebrow>
            <h2 id="faq-heading" className={`mt-4 ${H2}`}>
              Questions Owners Ask Us
            </h2>
          </Reveal>

          <div className="mt-10 space-y-2">
            {FAQS.map((item, idx) => (
              <Reveal key={item.q} delay={idx * 70} y={12}>
                <details
                  open={idx === 0}
                  className="l-faq group rounded-[22px] bg-white px-5 transition-shadow duration-300 open:shadow-[0_14px_36px_-20px_rgb(0_0_0/0.25)] sm:px-6"
                >
                  <summary className="flex cursor-pointer list-none items-center gap-3 py-5 text-left text-[16px] font-medium [&::-webkit-details-marker]:hidden">
                    <span
                      aria-hidden="true"
                      className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[#F1F1F2] text-[#8A8A90] transition-colors duration-200 group-open:bg-[#3B7DF0] group-open:text-white"
                    >
                      <ChevronDown className="size-4 -rotate-90 group-open:rotate-0 motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out" />
                    </span>
                    {item.q}
                  </summary>
                  <p
                    className={`pb-5 pl-10 text-[15px] leading-relaxed ${MUTED}`}
                  >
                    {item.a}
                  </p>
                </details>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Closing banner: the same sky and hills */}
        <section className="mx-auto max-w-6xl px-4 pt-24 sm:px-6 sm:pt-36 lg:px-8">
          <Reveal y={40}>
            <div className="relative overflow-hidden rounded-[32px] bg-[#5B8EE6] text-white">
              <SkyArt />
              <Clouds />
              <div className="relative flex flex-col items-center px-5 pb-40 pt-16 text-center sm:pb-56 sm:pt-20">
                <Eyebrow light>Ready to run a calmer PG?</Eyebrow>
                <h2 className="mt-4 max-w-2xl text-[32px] font-medium leading-[1.12] tracking-[-0.03em] sm:text-[48px]">
                  Give Your PG the Tools
                  <br className="hidden sm:block" /> to Stop Every Leak
                </h2>
                <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/90">
                  Create your owner account in 30 seconds, add your first
                  building, and print your gate QR poster today.
                </p>
                <div className="mt-8 flex flex-wrap justify-center gap-3">
                  <Link
                    to="/signup"
                    className={`${BTN_BLUE} py-2.5 pl-6 pr-2.5 text-[14.5px]`}
                  >
                    Get Started
                    <span className="inline-flex size-7 items-center justify-center rounded-full bg-white text-[#3B7DF0] transition-transform duration-200 ease-out group-hover:rotate-45">
                      <ArrowUpRight className="size-4" />
                    </span>
                  </Link>
                  <Link
                    to="/login"
                    className={`${BTN_GLASS} px-6 py-3 text-[14.5px]`}
                  >
                    Sign In
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* Footer: a white sheet with a large top radius and a giant wordmark rising out of the bottom */}
        <footer className="mt-24 overflow-hidden rounded-t-[36px] bg-white sm:mt-36 sm:rounded-t-[64px]">
          <div className="mx-auto max-w-6xl px-4 pt-14 sm:px-6 sm:pt-16 lg:px-8">
            <div className="flex items-center justify-between gap-4 border-b border-dashed border-[#E4E4E7] pb-8">
              <Link to="/" className="flex items-center gap-2.5">
                <img
                  src="/favicon.svg"
                  alt="Nivas OS"
                  className="size-7 rounded-lg"
                />
                <span className="text-[19px] font-semibold tracking-[-0.01em]">
                  Nivas OS
                </span>
              </Link>
              <Link
                to="/signup"
                className={`rounded-full bg-[#F1F1F2] px-4 py-2 text-[13.5px] font-medium hover:bg-[#E8E8EA] ${PRESS}`}
              >
                Create account
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
              <p
                className={`col-span-2 max-w-xs text-[14px] leading-relaxed lg:col-span-1 ${MUTED}`}
              >
                The operating system for Indian PG &amp; hostel owners—built to
                stop cash leaks, automate check-ins, and keep every bed
                accounted for.
              </p>

              {[
                {
                  head: 'Product',
                  links: [
                    ['Bed Board', '#features'],
                    ['QR Gate Check-in', '#features'],
                    ['Bank CSV Match', '#features'],
                    ['Cash Handover', '#features'],
                  ],
                },
                {
                  head: 'Solutions',
                  links: [
                    ['PG Owners', '#why'],
                    ['Caretakers', '#why'],
                    ['Multi-Building Ops', '#why'],
                    ['FAQ', '#faq'],
                  ],
                },
                {
                  head: 'Legal',
                  links: [
                    ['Privacy Policy', '/privacy'],
                    ['DPDP Act, 2023', '/privacy'],
                    ['Data Security (RLS)', '/privacy'],
                    ['Grievance Officer', 'mailto:privacy@nivasos.in'],
                  ],
                },
              ].map((col) => (
                <div key={col.head}>
                  <p className="text-[14px] font-medium">{col.head}</p>
                  <ul className={`mt-3 space-y-2 text-[14px] ${MUTED}`}>
                    {col.links.map(([label, href]) => (
                      <li key={label}>
                        {href.startsWith('/') ? (
                          <Link
                            to={href}
                            className="transition-colors hover:text-[#111113]"
                          >
                            {label}
                          </Link>
                        ) : (
                          <a
                            href={href}
                            className="transition-colors hover:text-[#111113]"
                          >
                            {label}
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div
              className={`mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-dashed border-[#E4E4E7] pt-6 text-[13px] ${SUBTLE}`}
            >
              <span>© 2026 Nivas OS. All rights reserved.</span>
              <span>Built in India for PG &amp; Hostel Operators</span>
            </div>

            <p
              ref={wordmarkRef}
              aria-hidden="true"
              className="-mb-[0.18em] mt-10 select-none whitespace-nowrap text-center text-[21vw] font-semibold leading-[0.9] tracking-[-0.06em] text-[#E6E6EA] lg:text-[250px]"
              style={wordmarkInView ? enter(0, 1100) : { opacity: 0 }}
            >
              Nivas OS
            </p>
          </div>
        </footer>

        {/* Pause control for every loop on the page (WCAG 2.2.2). Hidden when the OS already asks for less motion,
          since nothing loops then. The label says what pressing it will do, so no aria-pressed. */}
        {!reduced && (
          <button
            type="button"
            onClick={() => setMotionPaused((p) => !p)}
            className={`fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 rounded-full border border-black/[0.06] bg-white/85 px-4 py-2 text-[13px] font-medium shadow-[0_8px_24px_-10px_rgb(0_0_0/0.3)] backdrop-blur-xl hover:bg-white ${PRESS}`}
          >
            {motionPaused ? (
              <Play className="size-3.5" />
            ) : (
              <Pause className="size-3.5" />
            )}
            {motionPaused ? 'Play motion' : 'Pause motion'}
          </button>
        )}
      </div>
    </MotionPausedContext>
  )
}
