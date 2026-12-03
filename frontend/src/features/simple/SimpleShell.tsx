import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { VolumeX } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { HelpButton } from './parts/HelpButton'
import { Pic } from './pics/Pic'
import { SimpleToggle } from './SimpleToggle'
import { useSimpleMode } from './simpleMode'
import { LanguagePicker } from './voice/LanguagePicker'
import { speak, useVoiceUnavailable, type PhraseKey } from './voice/speak'
import './simple.css'

export interface SimpleShellProps {
  children: ReactNode
  /** Phrase spoken when tapping the top-right 🔊 button */
  speakKey?: PhraseKey
  /** Job key for the ? help button */
  helpJob?: string
  helpSteps?: string
}

export function SimpleShell({
  children,
  speakKey = 'home',
  helpJob = 'home',
  helpSteps,
}: SimpleShellProps) {
  const { membership } = useAuth()
  const { prefs, isPractice } = useSimpleMode()
  const voiceUnavailable = useVoiceUnavailable()
  const navigate = useNavigate()
  const location = useLocation()

  const base = membership?.role === 'owner' ? '/owner' : '/caretaker'
  const isAtHome = location.pathname === base || location.pathname === `${base}/`

  if (prefs.lang === null) {
    return (
      <div className="min-h-dvh bg-canvas text-ink">
        <div className="flex items-center justify-end p-3">
          <SimpleToggle />
        </div>
        <LanguagePicker />
      </div>
    )
  }

  return (
    <div
      data-testid="simple-shell"
      className="mx-auto flex h-dvh max-w-md flex-col justify-between overflow-hidden bg-canvas px-3 py-2 text-ink"
    >
      {/* Top fixed bar: Back (left), Practice badge / Exit toggle (center), Help + Speak (right) */}
      <header className="flex shrink-0 items-center justify-between gap-2 pb-1">
        <button
          type="button"
          data-testid="simple-back-btn"
          aria-label="Back"
          disabled={isAtHome}
          onClick={() => (isAtHome ? undefined : navigate(-1))}
          className="flex min-h-16 min-w-16 items-center justify-center rounded-2xl border border-line bg-surface shadow-sm active:scale-95 disabled:opacity-30"
        >
          <Pic id="back" size="sm" />
        </button>

        <div className="flex items-center gap-2">
          {isPractice && (
            <span
              data-testid="simple-practice-badge"
              className="rounded-full bg-yellow-300 px-2.5 py-1 text-xs font-extrabold text-yellow-950"
            >
              Practice
            </span>
          )}
          {isAtHome && <SimpleToggle />}
        </div>

        <div className="flex items-center gap-2">
          <HelpButton job={helpJob} stepsText={helpSteps} />
          <button
            type="button"
            data-testid="simple-speak-btn"
            aria-label="Speak again"
            onClick={() => void speak(speakKey)}
            className="relative flex min-h-16 min-w-16 items-center justify-center rounded-2xl border border-line bg-surface shadow-sm active:scale-95"
          >
            <Pic id="speak" size="sm" />
            {voiceUnavailable && (
              <span
                aria-label="No voice available"
                className="absolute -bottom-1 -right-1 rounded-full bg-surface p-0.5 text-red-600 shadow"
              >
                <VolumeX className="size-3.5" aria-hidden="true" />
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main content area — no scrolling */}
      <main className="flex min-h-0 flex-1 flex-col justify-between py-1">{children}</main>

      {/* Bottom fixed bar: Home in center */}
      <footer className="flex shrink-0 items-center justify-center pt-1">
        <button
          type="button"
          data-testid="simple-home-btn"
          aria-label="Home"
          onClick={() => navigate(base)}
          className="flex min-h-16 min-w-28 items-center justify-center rounded-2xl border border-line bg-surface px-6 shadow-sm active:scale-95"
        >
          <Pic id="home" size="sm" />
        </button>
      </footer>
    </div>
  )
}
