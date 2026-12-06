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
  const lang = prefs.lang ?? 'en'
  const hasVoice = useHasVoice(lang)
  // The first tap counts only for the language it was spoken in: after a change, the next tap starts again.
  const [primedLang, setPrimedLang] = useState<string | null>(null)
  const primed = primedLang === lang
  const setPrimed = (on: boolean) => setPrimedLang(on ? lang : null)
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
      clearTimer()
      setPrimed(false)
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
