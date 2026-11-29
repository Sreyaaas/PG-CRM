import { useState } from 'react'
import {
  ArrowRight,
  BedDouble,
  Building2,
  ChevronDown,
  Check,
  FileSpreadsheet,
  QrCode,
  Receipt,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import { RoleRedirect } from './ProtectedRoutes'

type RoleTab = 'caretakers' | 'owners' | 'multi'
type PreviewTab = 'Today' | 'Bed Board' | 'Check-ins' | 'Dues & Rent' | 'Cash'

const PREVIEW_TABS: Record<
  PreviewTab,
  {
    badge: string
    kpis: { label: string; value: string; tone?: string }[]
    cards: { title: string; sub: string; pill: string; highlight?: 'green' | 'amber' }[]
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
      { title: '2 QR check-ins waiting', sub: 'Tap to review & assign beds', pill: 'Review', highlight: 'amber' },
      { title: '101-B · Available now', sub: 'Floor 1 · ₹10,500/mo', pill: 'Vacant', highlight: 'green' },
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
      { title: '101-A · Anika Rao', sub: '₹10,500/mo · Bank statement matched', pill: 'Occupied' },
      { title: '101-B · Available', sub: 'Tap to share QR join link', pill: 'Vacant', highlight: 'green' },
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
      { title: 'Vikram Sharma', sub: 'Aadhaar uploaded · /join/hsr-a', pill: 'Approve', highlight: 'amber' },
      { title: 'Sneha Patel', sub: 'ID & emergency contact ready', pill: 'Approve', highlight: 'green' },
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
      { title: '103-B · Rahul Verma', sub: '₹9,500 due · 3 days overdue', pill: 'Remind', highlight: 'amber' },
      { title: '101-A · Anika Rao', sub: '₹10,500 paid · UPI verified', pill: 'Paid', highlight: 'green' },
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
      { title: 'Ravi (Caretaker)', sub: '2 cash payments logged today', pill: '₹18,500' },
      { title: 'Last Handover', sub: 'Signed off by owner · 26 Nov', pill: 'Verified', highlight: 'green' },
    ],
  },
}

const ROLES: {
  id: RoleTab
  label: string
  title: string
  desc: string
  points: string[]
  stat: string
  cta: string
  to: string
  icon: typeof UserCheck
}[] = [
  {
    id: 'caretakers',
    label: 'Caretakers',
    title: 'Caretakers',
    desc: 'Log cash on the spot, check vacant beds floor-by-floor, and approve walk-in QR check-ins from any phone.',
    points: ['Tap any empty bed to share QR', 'One-tap notice & move-out'],
    stat: 'Works offline',
    cta: 'Caretaker sign in',
    to: '/login',
    icon: UserCheck,
  },
  {
    id: 'owners',
    label: 'PG Owners',
    title: 'PG Owners',
    desc: 'Track real-time occupancy, match bank statements, approve discounts, and see every rupee handed over.',
    points: ['Automatic bank statement matching', 'Owner-only cash sign-off'],
    stat: 'Full payment history',
    cta: 'Get Started',
    to: '/signup',
    icon: ShieldCheck,
  },
  {
    id: 'multi',
    label: 'Multi-Building',
    title: 'Multi-Building Ops',
    desc: 'Switch between properties in one tap while keeping each building’s rent rules, deposits, and staff isolated.',
    points: ['Per-building QR & UPI', 'Role-scoped staff access'],
    stat: '1 to 50+ PGs',
    cta: 'Start free',
    to: '/signup',
    icon: Building2,
  },
]

const CAPABILITIES = [
  {
    icon: ShieldCheck,
    title: 'No missing cash or silent edits',
    desc: 'Payments cannot be quietly deleted. Caretakers log cash on the spot, and every rupee stays in their balance until you collect it.',
  },
  {
    icon: FileSpreadsheet,
    title: 'One-click bank statement match',
    desc: 'Upload your monthly UPI or bank statement CSV to automatically match payments against rent dues and spot mismatches.',
  },
  {
    icon: BedDouble,
    title: 'Floor-wise live bed board',
    desc: 'Filter by floor, AC/Non-AC, vacant, or on-notice beds. Tap any vacant bed to copy or open its QR join link.',
  },
  {
    icon: QrCode,
    title: '60-second gate QR check-in',
    desc: 'Print one poster per building. Walk-in tenants upload Aadhaar KYC and emergency contacts right in their browser.',
  },
  {
    icon: Receipt,
    title: 'Clean exit settlements',
    desc: 'Notice deadlines, deposit deductions, and prorated dues calculated to the rupee—with a shareable WhatsApp receipt.',
  },
  {
    icon: Smartphone,
    title: 'Built for spotty hallway Wi-Fi',
    desc: 'Install as an app on any Android phone or iPhone. Queues actions offline and syncs automatically when back online.',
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

const SERIF = { fontFamily: "'Instrument Serif', Georgia, serif" }

function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (window.navigator as { standalone?: boolean }).standalone === true
  )
}

export function LandingPage() {
  const { session } = useAuth()
  const [activeRole, setActiveRole] = useState<RoleTab>('owners')
  const [activePreview, setActivePreview] = useState<PreviewTab>('Bed Board')
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  if (session) {
    return <RoleRedirect />
  }

  if (isStandalonePwa()) {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="min-h-dvh bg-white text-[#0A0A0A] antialiased selection:bg-[#0A0A0A]/10">
      {/* MeetSense-inspired Sky + Rolling Hills Hero */}
      <div
        className="relative overflow-hidden bg-[#D8EBF4]"
        style={{
          backgroundImage: 'url(/hero-hills.png)',
          backgroundSize: 'cover',
          backgroundPosition: 'center bottom',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#DCEEF7]/90 via-[#E6F2F8]/55 to-transparent"
        />

        {/* Transparent Top Navbar */}
        <header className="relative z-10 mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2">
            <img src="/favicon.svg" alt="Nivas OS" className="size-7 rounded-lg shadow-xs" />
            <span className="text-[16px] font-bold tracking-[-0.02em] text-[#0A0A0A]">
              Nivas OS
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-[13px] font-medium text-[#27272A] md:flex">
            <a href="#roles" className="transition-colors hover:text-[#0A0A0A]">
              Who it&apos;s for
            </a>
            <a href="#features" className="transition-colors hover:text-[#0A0A0A]">
              Features
            </a>
            <a href="#faq" className="transition-colors hover:text-[#0A0A0A]">
              FAQ
            </a>
            <Link to="/privacy" className="transition-colors hover:text-[#0A0A0A]">
              Privacy
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="rounded-full bg-white/90 px-4 py-1.5 text-[12.5px] font-semibold text-[#0A0A0A] shadow-xs backdrop-blur-sm transition hover:bg-white"
            >
              Sign in
            </Link>
            <Link
              to="/signup"
              className="inline-flex items-center gap-1 rounded-full bg-[#0A0A0A] px-4 py-1.5 text-[12.5px] font-semibold text-white shadow-xs transition hover:bg-[#27272A]"
            >
              Start Free
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </header>

        {/* Centered Headline & Pill CTAs */}
        <section className="relative z-10 mx-auto max-w-3xl px-4 pt-12 text-center sm:px-6 sm:pt-16">
          <h1
            style={SERIF}
            className="text-[48px] font-normal leading-[1.0] tracking-[-0.02em] text-[#0A0A0A] sm:text-[68px]"
          >
            Run your PG.
            <br />
            Stay on track.
          </h1>

          <p className="mx-auto mt-3.5 max-w-md text-[14.5px] leading-relaxed text-[#3F3F46] sm:text-[15.5px]">
            Tracks beds, QR walk-in KYC, bank CSV reconciliation, and caretaker
            cash handovers automatically.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <Link
              to="/signup"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2.5 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#27272A]"
            >
              Get Started
              <ArrowRight className="size-3.5" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-5 py-2.5 text-[13px] font-semibold text-[#0A0A0A] shadow-xs backdrop-blur-sm transition hover:bg-white"
            >
              Sign in
            </Link>
          </div>
        </section>

        {/* Floating App Window over the hills */}
        <div className="relative z-10 mx-auto mt-10 max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-t-2xl border border-b-0 border-black/10 bg-white shadow-[0_24px_70px_-15px_rgba(0,0,0,0.28)]">
            <div className="flex items-center justify-between border-b border-[#F4F4F5] px-5 py-3">
              <div className="flex items-center gap-2">
                <img src="/favicon.svg" alt="" className="size-5 rounded" />
                <span className="text-[12.5px] font-semibold text-[#0A0A0A]">
                  Nivas OS — HSR Layout Building A
                </span>
              </div>
              <span className="rounded-full bg-[#F4F4F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#3F3F46]">
                {PREVIEW_TABS[activePreview].badge}
              </span>
            </div>

            {/* Mobile preview switcher */}
            <div className="flex gap-1.5 overflow-x-auto border-b border-[#F4F4F5] px-3.5 py-2 sm:hidden">
              {(Object.keys(PREVIEW_TABS) as PreviewTab[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setActivePreview(item)}
                  className={
                    activePreview === item
                      ? 'shrink-0 rounded-full bg-[#0A0A0A] px-3 py-1 text-[11.5px] font-semibold text-white'
                      : 'shrink-0 rounded-full bg-[#F4F4F5] px-3 py-1 text-[11.5px] font-medium text-[#52525B]'
                  }
                >
                  {item}
                </button>
              ))}
            </div>

            <div className="grid sm:grid-cols-[165px_minmax(0,1fr)]">
              <aside className="hidden border-r border-[#F4F4F5] p-3 text-[12px] sm:block">
                <div className="space-y-1">
                  {(Object.keys(PREVIEW_TABS) as PreviewTab[]).map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setActivePreview(item)}
                      className={
                        activePreview === item
                          ? 'w-full rounded-lg bg-[#0A0A0A] px-3 py-1.5 text-left font-semibold text-white transition cursor-pointer'
                          : 'w-full rounded-lg px-3 py-1.5 text-left font-medium text-[#71717A] transition hover:bg-[#F4F4F5] hover:text-[#0A0A0A] cursor-pointer'
                      }
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </aside>

              <div className="p-3.5 sm:p-5">
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  {PREVIEW_TABS[activePreview].kpis.map((kpi) => (
                    <div key={kpi.label} className="rounded-xl border border-[#E4E4E7] p-2.5 sm:p-3">
                      <p className="text-[10.5px] font-medium text-[#71717A] sm:text-[11px]">
                        {kpi.label}
                      </p>
                      <p className={`mt-0.5 text-[18px] font-bold tabular-nums sm:text-[22px] ${kpi.tone ?? ''}`}>
                        {kpi.value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {PREVIEW_TABS[activePreview].cards.map((card) => (
                    <div
                      key={card.title}
                      className={
                        card.highlight === 'green'
                          ? 'rounded-xl border border-emerald-200 bg-emerald-50/50 p-3'
                          : card.highlight === 'amber'
                            ? 'rounded-xl border border-amber-200 bg-amber-50/50 p-3'
                            : 'rounded-xl border border-[#E4E4E7] p-3'
                      }
                    >
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-bold tabular-nums">{card.title}</span>
                        <span
                          className={
                            card.highlight === 'green'
                              ? 'rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800'
                              : card.highlight === 'amber'
                                ? 'rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800'
                                : 'rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[10.5px] font-semibold'
                          }
                        >
                          {card.pill}
                        </span>
                      </div>
                      <p
                        className={
                          card.highlight === 'green'
                            ? 'mt-1 text-[11.5px] text-emerald-800'
                            : card.highlight === 'amber'
                              ? 'mt-1 text-[11.5px] text-amber-800'
                              : 'mt-1 text-[11.5px] text-[#71717A]'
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
      </div>

      {/* Euphoria-inspired 3-Card Role Switcher */}
      <section id="roles" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#71717A]">
            For PG Owners &amp; Caretakers
          </p>

          <h2
            style={SERIF}
            className="mt-3 text-[36px] font-normal leading-[1.08] tracking-[-0.02em] text-[#0A0A0A] sm:text-[48px]"
          >
            Nivas OS Turns Scattered{' '}
            <span className="text-[#A1A1AA]">WhatsApp</span> Into{' '}
            <span className="text-[#A1A1AA]">Structured</span> Execution
          </h2>

          <div
            role="tablist"
            aria-label="Choose role"
            className="mt-7 inline-flex flex-wrap justify-center gap-2"
          >
            {ROLES.map((r) => {
              const selected = activeRole === r.id
              return (
                <button
                  key={r.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveRole(r.id)}
                  className={
                    selected
                      ? 'inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-1.5 text-[12.5px] font-semibold text-white transition cursor-pointer'
                      : 'inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-4 py-1.5 text-[12.5px] font-medium text-[#52525B] hover:text-[#0A0A0A] cursor-pointer'
                  }
                >
                  {r.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-12 grid items-stretch gap-5 md:grid-cols-3">
          {ROLES.map((card) => {
            const isSelected = activeRole === card.id
            const Icon = card.icon
            return (
              <div
                key={card.id}
                onClick={() => setActiveRole(card.id)}
                className={
                  isSelected
                    ? 'flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-[#0A0A0A] bg-[#0A0A0A] text-white shadow-2xl transition-all md:-translate-y-2'
                    : 'flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white text-[#0A0A0A] shadow-xs transition-all hover:border-[#D4D4D8]'
                }
              >
                <div className="p-6 sm:p-7">
                  <div
                    className={
                      isSelected
                        ? 'inline-flex size-9 items-center justify-center rounded-full bg-white text-[#0A0A0A]'
                        : 'inline-flex size-9 items-center justify-center rounded-full bg-[#0A0A0A] text-white'
                    }
                  >
                    <Icon className="size-4" />
                  </div>

                  <h3 className="mt-5 text-[19px] font-bold tracking-[-0.01em]">
                    {card.title}
                  </h3>
                  <p
                    className={
                      isSelected
                        ? 'mt-2 text-[13.5px] leading-relaxed text-white/70'
                        : 'mt-2 text-[13.5px] leading-relaxed text-[#52525B]'
                    }
                  >
                    {card.desc}
                  </p>

                  <ul className="mt-5 space-y-2 text-[13px]">
                    {card.points.map((pt) => (
                      <li key={pt} className="flex items-center gap-2">
                        <Check
                          className={
                            isSelected ? 'size-3.5 text-white' : 'size-3.5 text-[#0A0A0A]'
                          }
                        />
                        <span className={isSelected ? 'text-white/90' : 'text-[#3F3F46]'}>
                          {pt}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div
                  className={
                    isSelected
                      ? 'flex items-center justify-between bg-white px-6 py-3.5 text-[12.5px] font-semibold text-[#0A0A0A]'
                      : 'flex items-center justify-between border-t border-[#F4F4F5] px-6 py-3.5 text-[12.5px] font-semibold text-[#0A0A0A]'
                  }
                >
                  <span className="text-[#71717A]">{card.stat}</span>
                  <Link
                    to={card.to}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 hover:underline"
                  >
                    {card.cta}
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="features" className="border-t border-[#F4F4F5] bg-[#FAFAFA] py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#71717A]">
              Platform Capabilities
            </p>
            <h2
              style={SERIF}
              className="mt-3 text-[36px] font-normal leading-[1.08] tracking-[-0.02em] text-[#0A0A0A] sm:text-[48px]"
            >
              Built to <span className="text-[#A1A1AA]">Stop Leaks</span>, Not
              Just Store Names
            </h2>
            <p className="mt-3 text-[15px] text-[#52525B]">
              Every feature is designed around real Indian PG operations—from
              gate check-in to final deposit refund.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((cap, index) => (
              <div
                key={cap.title}
                className="rounded-2xl border border-[#E4E4E7] bg-white p-6 transition hover:border-[#D4D4D8]"
              >
                <span className="text-[12px] font-semibold tracking-wider text-[#A1A1AA] tabular-nums">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3 className="mt-3 text-[16px] font-bold text-[#0A0A0A]">
                  {cap.title}
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#52525B]">
                  {cap.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Before vs After Comparison */}
      <section className="border-t border-[#F4F4F5] py-20 sm:py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#71717A]">
              Why Switch
            </p>
            <h2
              style={SERIF}
              className="mt-3 text-[36px] font-normal leading-[1.08] tracking-[-0.02em] text-[#0A0A0A] sm:text-[46px]"
            >
              From <span className="text-[#A1A1AA]">WhatsApp &amp; Excel</span>{' '}
              to One System
            </h2>
          </div>

          <div className="mt-10 overflow-hidden rounded-2xl border border-[#E4E4E7]">
            <div className="hidden grid-cols-3 border-b border-[#E4E4E7] bg-[#FAFAFA] px-5 py-3 text-[12px] font-bold uppercase tracking-wider text-[#71717A] sm:grid">
              <span>Workflow</span>
              <span>Before (Manual)</span>
              <span className="text-[#0A0A0A]">With Nivas OS</span>
            </div>
            <div className="divide-y divide-[#F4F4F5] text-[13.5px]">
              {COMPARISON.map((row) => (
                <div
                  key={row.topic}
                  className="grid gap-1.5 px-4 py-4 sm:grid-cols-3 sm:items-center sm:gap-4 sm:px-5"
                >
                  <span className="font-semibold text-[#0A0A0A]">{row.topic}</span>
                  <span className="text-[#71717A]">
                    <span className="font-medium text-[#A1A1AA] sm:hidden">Before: </span>
                    {row.before}
                  </span>
                  <span className="inline-flex items-start gap-2 font-medium text-[#0A0A0A] sm:items-center">
                    <Check className="mt-0.5 size-4 shrink-0 text-emerald-700 sm:mt-0" />
                    {row.after}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="border-t border-[#F4F4F5] bg-[#FAFAFA] py-20 sm:py-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#71717A]">
              Common Questions
            </p>
            <h2
              style={SERIF}
              className="mt-3 text-[34px] font-normal leading-[1.08] tracking-[-0.02em] text-[#0A0A0A] sm:text-[44px]"
            >
              Frequently Asked Questions
            </h2>
          </div>

          <div className="mt-10 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold text-[#0A0A0A] cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`size-4 shrink-0 text-[#71717A] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-[#F4F4F5] px-5 py-4 text-[14px] leading-relaxed text-[#52525B]">
                      {item.a}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6">
        <h2
          style={SERIF}
          className="text-[38px] font-normal leading-[1.06] tracking-[-0.02em] text-[#0A0A0A] sm:text-[50px]"
        >
          Ready to run a calmer PG?
        </h2>
        <p className="mx-auto mt-3 max-w-md text-[15px] text-[#52525B]">
          Create your owner account in 30 seconds, add your first building, and
          print your gate QR poster today.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            to="/signup"
            className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-3 text-[13.5px] font-semibold text-white shadow-sm transition hover:bg-[#27272A]"
          >
            Get Started Free
            <ArrowRight className="size-4" />
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 rounded-full border border-[#E4E4E7] bg-white px-6 py-3 text-[13.5px] font-semibold text-[#0A0A0A] transition hover:bg-[#F4F4F5]"
          >
            Sign in
          </Link>
        </div>
      </section>

      {/* Illustrated Multi-Column Footer matching Hero Theme */}
      <footer
        className="relative overflow-hidden bg-[#0E2F26] text-white"
        style={{
          backgroundImage: 'url(/footer-art.png)',
          backgroundSize: 'cover',
          backgroundPosition: 'center bottom',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0C2921]/92 via-[#0E3329]/70 to-transparent"
        />

        <div className="relative z-10 mx-auto max-w-6xl px-4 pb-24 pt-12 sm:px-6 sm:pb-48 sm:pt-16 lg:px-8">
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,1fr))]">
            <div className="col-span-2 lg:col-span-1">
              <Link to="/" className="flex items-center gap-2.5">
                <img src="/favicon.svg" alt="Nivas OS" className="size-7 rounded-lg" />
                <span className="text-[17px] font-bold tracking-[-0.02em] text-white">
                  Nivas OS
                </span>
              </Link>
              <p className="mt-3 max-w-xs text-[13.5px] leading-relaxed text-white/75">
                The operating system for Indian PG &amp; hostel owners—built to
                stop cash leaks, automate check-ins, and keep every bed accounted for.
              </p>
            </div>

            <div>
              <p className="text-[13px] font-semibold text-white">Product</p>
              <ul className="mt-3 space-y-2 text-[13px] text-white/75">
                <li><a href="#features" className="transition-colors hover:text-white">Bed Board</a></li>
                <li><a href="#features" className="transition-colors hover:text-white">QR Gate Check-in</a></li>
                <li><a href="#features" className="transition-colors hover:text-white">Bank CSV Match</a></li>
                <li><a href="#features" className="transition-colors hover:text-white">Cash Handover</a></li>
                <li><a href="#features" className="transition-colors hover:text-white">Exit Settlements</a></li>
              </ul>
            </div>

            <div>
              <p className="text-[13px] font-semibold text-white">Solutions</p>
              <ul className="mt-3 space-y-2 text-[13px] text-white/75">
                <li><a href="#roles" className="transition-colors hover:text-white">PG Owners</a></li>
                <li><a href="#roles" className="transition-colors hover:text-white">Caretakers</a></li>
                <li><a href="#roles" className="transition-colors hover:text-white">Multi-Building Ops</a></li>
                <li><a href="#roles" className="transition-colors hover:text-white">Student Hostels</a></li>
              </ul>
            </div>

            <div>
              <p className="text-[13px] font-semibold text-white">Platform</p>
              <ul className="mt-3 space-y-2 text-[13px] text-white/75">
                <li><a href="#features" className="transition-colors hover:text-white">Capabilities</a></li>
                <li><a href="#faq" className="transition-colors hover:text-white">FAQ</a></li>
                <li><Link to="/login" className="transition-colors hover:text-white">Sign in</Link></li>
                <li><Link to="/signup" className="transition-colors hover:text-white">Create account</Link></li>
              </ul>
            </div>

            <div>
              <p className="text-[13px] font-semibold text-white">Legal</p>
              <ul className="mt-3 space-y-2 text-[13px] text-white/75">
                <li><Link to="/privacy" className="transition-colors hover:text-white">Privacy Policy</Link></li>
                <li><Link to="/privacy" className="transition-colors hover:text-white">DPDP Act, 2023</Link></li>
                <li><Link to="/privacy" className="transition-colors hover:text-white">Data Security (RLS)</Link></li>
                <li><a href="mailto:privacy@nivasos.in" className="transition-colors hover:text-white">Grievance Officer</a></li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-6 text-[12.5px] text-white/70">
            <span>© 2026 Nivas OS. All rights reserved.</span>
            <span>Built in India for PG &amp; Hostel Operators</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
