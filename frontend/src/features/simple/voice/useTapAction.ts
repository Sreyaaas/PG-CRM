import { useEffect, useRef, useState } from 'react'
import { useSimpleMode } from '../simpleMode'
import { speak, useHasVoice, type PhraseKey } from './speak'

const LEARNING_WINDOW_MS = 3000

/**
 * Learning mode: first tap highlights + speaks; second tap within 3 s runs `onAction`.
 * Confident mode: single tap runs `onAction` immediately.
 * No voice on this phone for the language: the first tap would say nothing, so it runs `onAction` at once.
 */
export function useTapAction(
  phraseKey: PhraseKey,
  onAction: () => void,
  vars?: Record<string, string | number>,
) {
  const { prefs } = useSimpleMode()
  const hasVoice = useHasVoice(prefs.lang ?? 'en')
  const [primed, setPrimed] = useState(false)
  const timerRef = useRef<number | null>(null)

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  useEffect(() => clearTimer, [])

  const handleTap = () => {
    if (prefs.tapMode === 'confident' || !hasVoice) {
      onAction()
      return
    }
    if (primed) {
      clearTimer()
      setPrimed(false)
      onAction()
      return
    }
    setPrimed(true)
    void speak(phraseKey, vars)
    clearTimer()
    timerRef.current = window.setTimeout(() => {
      setPrimed(false)
    }, LEARNING_WINDOW_MS)
  }

  return { primed, handleTap }
}
