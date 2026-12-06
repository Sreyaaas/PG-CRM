import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { VolumeX } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { ExitConfirm } from './parts/ExitConfirm'
import { Pic } from './pics/Pic'
import { SimpleToggle } from './SimpleToggle'
import { useSimpleMode } from './simpleMode'
import { LanguagePicker } from './voice/LanguagePicker'
import { LANG_OPTIONS } from './voice/languages'
import { getPhraseText } from './voice/phrases'
import { usePackState, useVoicePack } from './voice/packs'
import { speak, useHasVoice, usePhoneHasVoice, useVoiceUnavailable, type PhraseKey } from './voice/speak'
import './simple.css'

export interface SimpleShellProps {
  children: ReactNode
}

/** What the 🔊 button says on each screen: the name of the job the owner is in (`/owner/s/<job>/...`). */
const SCREEN_PHRASE: Record<string, PhraseKey> = {
  due: 'money-due',
  beds: 'rooms',
  tenant: 'tenant',
  people: 'tenants',
  spends: 'spends',
  activity: 'activity',
  today: 'close-day',
  account: 'account',
  leaving: 'bed-leaving',
  approvals: 'approvals',
  waiting: 'person-arriving',
  complaint: 'complaint',
  cash: 'cash-handover',
  collect: 'collect-rent',
  mycash: 'my-cash',
  expense: 'expense',
  month: 'this-month',
  upi: 'upi-check',
  deposit: 'deposit-return',
  setup: 'setup',
}

function screenPhrase(pathname: string): PhraseKey {
  const job = /\/s\/([a-z]+)/.exec(pathname)?.[1]
  if (job === 'setup' && pathname.includes('/setup/staff')) return 'staff'
  return (job && SCREEN_PHRASE[job]) || 'home'
}

export function SimpleShell({ children }: SimpleShellProps) {
  const { membership } = useAuth()
  const { prefs, isPractice, turnOff } = useSimpleMode()
  // A panel over the current screen: choosing the language again, or "leave Simple Mode?".
  const [panel, setPanel] = useState<null | 'language' | 'exit'>(null)
  // Muted mark: the phone has no voice for the chosen language, or the last line could not be said.
  const hasVoice = useHasVoice(prefs.lang ?? 'en')
  const voiceUnavailable = useVoiceUnavailable() || !hasVoice
  // No voice on this phone for the language: its voice pack comes down once, with a ring round the speaker meanwhile.
  useVoicePack(prefs.lang ?? 'en', usePhoneHasVoice(prefs.lang ?? 'en'))
  const pack = usePackState(prefs.lang ?? 'en')
  const packProgress = pack.status === 'downloading' ? pack.progress : null
  const navigate = useNavigate()
  const location = useLocation()

  const base = membership?.role === 'owner' ? '/owner' : '/caretaker'
  const isAtHome = location.pathname === base || location.pathname === `${base}/`
  const glyph = LANG_OPTIONS.find((o) => o.lang === prefs.lang)?.glyph ?? 'A'

  // Every new screen (a new page, or the next step inside a job) rises in, so the owner sees that something changed.
  const screenRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const host = screenRef.current
    if (!host) return
    let shown: Element | null = null
    let shownId: string | null = null
    const enter = () => {
      const el = host.firstElementChild as HTMLElement | null
      const id = el?.getAttribute('data-testid') ?? null
      if (!el || (el === shown && id === shownId)) return
      shown = el
      shownId = id
      if (typeof el.animate !== 'function' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
      el.animate(
        [
          { opacity: 0, transform: 'translateY(4px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      )
    }
    enter()
    const watcher = new MutationObserver(enter)
    watcher.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-testid'] })
    return () => watcher.disconnect()
  }, [prefs.lang])

  const leave = () => {
    setPanel(null)
    navigate(base)
    turnOff()
  }

  if (prefs.lang === null) {
    return (
      <div className="sm-root min-h-dvh">
        <div className="flex items-center justify-end p-3">
          <SimpleToggle />
        </div>
        <LanguagePicker />
      </div>
    )
  }

  return (
    <div data-testid="simple-shell" className="sm-root h-dvh overflow-hidden">
      <div className="mx-auto flex h-full max-w-md flex-col justify-between px-4 pb-4 pt-3">
        {/* Header: Back (left); language and exit together (middle); speak (right). Quiet, no cards. */}
        <header className="flex shrink-0 items-center justify-between gap-1 pb-2">
          <button
            type="button"
            data-testid="simple-back-btn"
            aria-label="Back"
            disabled={isAtHome && panel === null}
            onClick={() => (panel !== null ? setPanel(null) : isAtHome ? undefined : navigate(-1))}
            className="sm-ghost flex size-12 items-center justify-center rounded-full disabled:opacity-25"
          >
            <Pic id="back" size="sm" variant="bare" className="!text-ink" />
          </button>

          <div className="flex items-center rounded-full border border-[var(--line)] bg-surface p-1">
            <button
              type="button"
              data-testid="simple-language-btn"
              aria-label="Change language"
              aria-pressed={panel === 'language'}
              onClick={() => {
                void speak('language')
                setPanel(panel === 'language' ? null : 'language')
              }}
              className="sm-ghost flex size-11 items-center justify-center rounded-full text-xl font-bold text-ink aria-pressed:bg-[var(--surface-3)]"
            >
              {glyph}
            </button>
            <span aria-hidden="true" className="mx-0.5 h-6 w-px bg-[var(--line)]" />
            <SimpleToggle onExit={() => setPanel('exit')} />
          </div>

          <div className="flex items-center">
            <button
              type="button"
              data-testid="simple-speak-btn"
              aria-label="Speak again"
              onClick={() => void speak(screenPhrase(location.pathname))}
              className="sm-ghost relative flex size-12 items-center justify-center rounded-full"
            >
              <Pic id="speak" size="sm" variant="bare" className="!text-ink" />
              {packProgress !== null && (
                <svg
                  data-testid="voice-pack-progress"
                  role="progressbar"
                  aria-label="Downloading the voice"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(packProgress * 100)}
                  viewBox="0 0 48 48"
                  className="pointer-events-none absolute inset-0 size-12 -rotate-90"
                >
                  <circle cx="24" cy="24" r="22" fill="none" strokeWidth="3" className="stroke-[var(--line)]" />
                  <circle
                    cx="24"
                    cy="24"
                    r="22"
                    fill="none"
                    strokeWidth="3"
                    strokeLinecap="round"
                    pathLength={100}
                    strokeDasharray={`${Math.max(2, packProgress * 100)} 100`}
                    className="stroke-[var(--sm-ok)] transition-[stroke-dasharray] duration-200"
                  />
                </svg>
              )}
              {voiceUnavailable && packProgress === null && (
                <span
                  aria-label="No voice available"
                  className="absolute -bottom-0.5 -right-0.5 rounded-full bg-[var(--surface)] p-0.5 text-[var(--sm-money-due)] shadow-sm"
                >
                  <VolumeX className="size-3.5" aria-hidden="true" />
                </span>
              )}
            </button>
          </div>
        </header>

        {isPractice && (
          <div
            data-testid="simple-practice-badge"
            className="mb-1 shrink-0 self-center rounded-full bg-brand-soft px-3 py-0.5 text-xs font-bold text-brand-ink"
          >
            {getPhraseText('practice-mode', prefs.lang ?? 'en')}
          </div>
        )}

        {/* Main content area — no scrolling. A panel rises over the screen without losing its place. */}
        <main className="flex min-h-0 flex-1 flex-col justify-between py-1">
          {panel === 'language' && (
            <LanguagePicker embedded current={prefs.lang} onPicked={() => setPanel(null)} />
          )}
          {panel === 'exit' && <ExitConfirm onExit={leave} onStay={() => setPanel(null)} />}
          <div ref={screenRef} className={panel === null ? 'contents' : 'hidden'}>
            {children}
          </div>
        </main>

        {/* Bottom: Home, always in the same place */}
        <footer className="flex shrink-0 items-center justify-center pt-2">
          <button
            type="button"
            data-testid="simple-home-btn"
            aria-label="Home"
            onClick={() => {
              setPanel(null)
              navigate(base)
            }}
            className="sm-press flex min-h-14 min-w-40 items-center justify-center gap-2 rounded-full !border-transparent bg-[var(--sm-ink)] px-8"
          >
            <Pic id="home" size="sm" variant="bare" className="!size-6 !text-[var(--surface)]" />
            <span className="text-base font-semibold text-[var(--surface)]">{getPhraseText('home', prefs.lang ?? 'en')}</span>
          </button>
        </footer>
      </div>
    </div>
  )
}
