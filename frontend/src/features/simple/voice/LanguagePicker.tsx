import { useEffect } from 'react'
import { Volume2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { setSimpleModePref, type SimpleLang } from '../simpleMode'
import { speak, stopSpeaking } from './speak'

const LANG_OPTIONS: { lang: SimpleLang; glyph: string; name: string }[] = [
  { lang: 'kn', glyph: 'ಅ', name: 'Kannada' },
  { lang: 'hi', glyph: 'अ', name: 'Hindi' },
  { lang: 'ta', glyph: 'அ', name: 'Tamil' },
  { lang: 'te', glyph: 'అ', name: 'Telugu' },
  { lang: 'en', glyph: 'A', name: 'English' },
]

export function LanguagePicker({ onPicked }: { onPicked?: (lang: SimpleLang) => void }) {
  useEffect(() => {
    let cancelled = false
    async function playSequence() {
      for (const opt of LANG_OPTIONS) {
        if (cancelled) return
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
    <div className="flex min-h-[calc(100dvh-5rem)] flex-col items-center justify-center gap-6 p-4">
      <div className="flex items-center gap-3">
        <Volume2 className="size-10 text-brand-ink" aria-hidden="true" />
        <span className="text-2xl font-extrabold text-ink">Language</span>
      </div>
      <div className="grid w-full max-w-md grid-cols-2 gap-4">
        {LANG_OPTIONS.map((opt) => (
          <button
            key={opt.lang}
            type="button"
            data-testid={`lang-${opt.lang}`}
            aria-label={opt.name}
            onClick={() => pick(opt.lang)}
            className={cn(
              'flex min-h-28 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-line bg-surface p-4 shadow-sm active:scale-95',
            )}
          >
            <span className="text-5xl font-black text-ink">{opt.glyph}</span>
            <span className="text-sm font-semibold text-muted">{opt.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
