import { useEffect, type CSSProperties } from 'react'
import { Pic } from '../pics/Pic'
import { cn } from '@/lib/utils'
import { setSimpleModePref, type SimpleLang } from '../simpleMode'
import { LANG_OPTIONS } from './languages'
import { getPhraseText } from './phrases'
import { canSpeak, speak, stopSpeaking } from './speak'


export function LanguagePicker({
  onPicked,
  embedded = false,
  current = null,
}: {
  onPicked?: (lang: SimpleLang) => void
  /** Inside the Simple frame (changing language later): fill the space between the bars. */
  embedded?: boolean
  current?: SimpleLang | null
}) {
  useEffect(() => {
    let cancelled = false
    async function playSequence() {
      for (const opt of LANG_OPTIONS) {
        if (cancelled) return
        // Only the languages this phone has a voice for; the others would be silent or garbled.
        if (!canSpeak(opt.lang)) continue
        await speak('hello', undefined, opt.lang)
      }
    }
    void playSequence()
    return () => {
      cancelled = true
      stopSpeaking()
    }
  }, [])

  const pick = (lang: SimpleLang) => {
    stopSpeaking()
    setSimpleModePref('lang', lang)
    onPicked?.(lang)
  }

  return (
    <div
      data-testid="simple-language-picker"
      className={cn(
        'sm-sheet flex flex-col items-center justify-center gap-6 p-4',
        embedded ? 'min-h-0 flex-1 gap-4 p-1' : 'min-h-[calc(100dvh-5rem)]',
      )}
    >
      <div className="flex items-center gap-3">
        <Pic id="language" size="lg" />
        <span className="text-2xl font-bold text-ink">{getPhraseText('language', current ?? 'en')}</span>
      </div>
      <div className="grid w-full max-w-md grid-cols-2 gap-4">
        {LANG_OPTIONS.map((opt, i) => (
          <button
            key={opt.lang}
            type="button"
            data-testid={`lang-${opt.lang}`}
            aria-label={opt.name}
            aria-pressed={current === opt.lang}
            onClick={() => pick(opt.lang)}
            style={{ '--i': i + 2 } as CSSProperties}
            className={cn(
              'sm-press sm-tile-in flex flex-col items-center justify-center gap-1 rounded-card bg-surface p-4',
              embedded ? 'min-h-24' : 'min-h-28',
            )}
          >
            <span className="text-5xl font-bold text-ink">{opt.glyph}</span>
            <span className="text-sm font-semibold text-muted">{opt.native}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
