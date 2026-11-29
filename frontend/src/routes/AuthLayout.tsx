import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

const SERIF = { fontFamily: "'Instrument Serif', Georgia, serif" }

/**
 * Full-page layout for sign-in, sign-up and the org picker: sky-to-hills backdrop,
 * top-left brand link, and a crisp white card with an Instrument Serif heading.
 */
export function AuthLayout({
  title,
  description,
  aside,
  footer,
  children,
}: {
  /** Two lines: [first, second]. Rendered as one heading so its accessible name reads naturally. */
  title: [string, string]
  description?: ReactNode
  aside?: ReactNode
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <div
      className="relative flex min-h-dvh flex-col overflow-hidden bg-[#D8EBF4] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-[#0A0A0A]"
      style={{
        backgroundImage: 'url(/hero-hills.png)',
        backgroundSize: 'cover',
        backgroundPosition: 'center bottom',
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#DCEEF7]/92 via-[#E6F2F8]/65 to-black/20"
      />

      <header className="safe-x relative z-10 mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <img src="/favicon.svg" alt="Nivas OS" className="size-7 rounded-lg shadow-xs" />
          <span className="text-[16px] font-bold tracking-[-0.02em] text-[#0A0A0A]">
            Nivas OS
          </span>
        </Link>
        <div className="flex items-center gap-3">
          {aside}
          <Link
            to="/"
            className="rounded-full bg-white/85 px-3.5 py-1.5 text-[12.5px] font-semibold text-[#0A0A0A] shadow-xs backdrop-blur-sm transition hover:bg-white"
          >
            Back to home
          </Link>
        </div>
      </header>

      <main className="relative z-10 flex w-full flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6">
        <div
          style={{ colorScheme: 'light' }}
          className="w-full max-w-[420px] rounded-2xl border border-black/10 bg-white/95 p-6 text-[#0A0A0A] shadow-[0_24px_70px_-15px_rgba(0,0,0,0.22)] backdrop-blur-md sm:p-8 [&_label]:text-[#18181B] [&_input]:border-[#E4E4E7] [&_input]:bg-white [&_input]:text-[#0A0A0A] [&_input]:placeholder:text-[#A1A1AA]"
        >
          <h1
            style={SERIF}
            className="text-[38px] font-normal leading-[1.04] tracking-[-0.02em] text-[#0A0A0A] sm:text-[44px]"
          >
            <span className="block">{title[0]}</span>{' '}
            <span className="block">{title[1]}</span>
          </h1>
          {description && (
            <p className="mt-2.5 text-[14.5px] text-[#52525B]">{description}</p>
          )}
          <div className="mt-7">{children}</div>
          {footer && (
            <div className="mt-7 border-t border-[#F4F4F5] pt-5 text-[13.5px] text-[#52525B]">
              {footer}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
