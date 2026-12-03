import { useEffect } from 'react'
import { Pic } from '../pics/Pic'
import { speak, speakText } from '../voice/speak'

export interface ResultScreenProps {
  ok: boolean
  errorMessage?: string | null
  whatsappUrl?: string | null
  onHome: () => void
}

export function ResultScreen({ ok, errorMessage, whatsappUrl, onHome }: ResultScreenProps) {
  useEffect(() => {
    if (ok) {
      void speak('saved')
      try {
        navigator.vibrate?.(120)
      } catch {
        // ignore
      }
    } else if (errorMessage) {
      void speakText(errorMessage)
    } else {
      void speak('error-happened')
    }
  }, [ok, errorMessage])

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-4 text-center">
      <div className={ok ? 'animate-bounce' : ''}>
        <Pic id={ok ? 'ok' : 'cancel'} size="xl" />
      </div>

      {!ok && errorMessage && (
        <p data-testid="simple-error-message" className="max-w-xs text-sm font-semibold text-red-600">
          {errorMessage}
        </p>
      )}

      {ok && whatsappUrl && (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="simple-whatsapp-link"
          className="flex min-h-20 w-full max-w-xs items-center justify-center gap-3 rounded-2xl border-2 border-green-600 bg-green-600 p-4 text-white shadow-md active:scale-95"
        >
          <Pic id="whatsapp" size="md" />
        </a>
      )}

      <button
        type="button"
        data-testid="simple-result-home"
        onClick={onHome}
        className="flex min-h-20 w-full max-w-xs items-center justify-center rounded-2xl border-2 border-line bg-surface p-4 shadow-sm active:scale-95"
      >
        <Pic id="home" size="md" />
      </button>
    </div>
  )
}
