import { useEffect } from 'react'
import { Pic } from '../pics/Pic'
import { SavedMark } from './SavedMark'
import { speak, speakText } from '../voice/speak'
import { ActionLabel } from './ActionLabel'
import { ACTION_BTN } from './actionButton'
import { cn } from '@/lib/utils'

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
      {ok ? (
        <SavedMark />
      ) : (
        <Pic id="cancel" size="lg" className="sm-arrive !rounded-full" />
      )}

      {!ok && errorMessage && (
        <p data-testid="simple-error-message" className="max-w-xs text-base font-bold text-[var(--sm-cancel)]">
          {errorMessage}
        </p>
      )}

      {ok && whatsappUrl && (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="simple-whatsapp-link"
          className={cn(ACTION_BTN, 'w-full max-w-xs !border-transparent bg-[var(--sm-whatsapp)]')}
        >
          <ActionLabel pic="whatsapp" phrase="whatsapp" tone="white" />
        </a>
      )}

      <button
        type="button"
        data-testid="simple-result-home"
        onClick={onHome}
        className={cn(ACTION_BTN, 'w-full max-w-xs bg-surface')}
      >
        <ActionLabel pic="home" phrase="home" />
      </button>
    </div>
  )
}
