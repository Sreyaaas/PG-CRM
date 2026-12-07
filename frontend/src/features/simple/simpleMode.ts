import { useCallback, useSyncExternalStore } from 'react'

export type SimpleModeChoice = 'on' | 'off'
export type SimpleLang = 'kn' | 'hi' | 'ta' | 'te' | 'en'
export type SimpleTapMode = 'learning' | 'confident'
export type SimplePracticeChoice = 'on' | 'off'

export interface SimpleModePrefs {
  mode: SimpleModeChoice
  lang: SimpleLang | null
  tapMode: SimpleTapMode
  helperPhone: string
  practice: SimplePracticeChoice
}

export const SIMPLE_MODE_KEY = 'pgcrm_simple_mode'
export const SIMPLE_LANG_KEY = 'pgcrm_simple_lang'
export const SIMPLE_TAP_KEY = 'pgcrm_simple_tap'
export const SIMPLE_HELPER_PHONE_KEY = 'pgcrm_simple_helper_phone'
export const SIMPLE_PRACTICE_KEY = 'pgcrm_simple_practice'

const ALLOWED_MODE: readonly SimpleModeChoice[] = ['on', 'off']
const ALLOWED_LANG: readonly SimpleLang[] = ['kn', 'hi', 'ta', 'te', 'en']
const ALLOWED_TAP: readonly SimpleTapMode[] = ['learning', 'confident']
const ALLOWED_PRACTICE: readonly SimplePracticeChoice[] = ['on', 'off']

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

function readRaw(key: string): string | null {
  try {
    return getStorage()?.getItem(key) ?? null
  } catch {
    return null
  }
}

function readChoice<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  const raw = readRaw(key)
  return raw && (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback
}

function readLang(): SimpleLang | null {
  const raw = readRaw(SIMPLE_LANG_KEY)
  return raw && (ALLOWED_LANG as readonly string[]).includes(raw) ? (raw as SimpleLang) : null
}

function readHelperPhone(): string {
  const raw = readRaw(SIMPLE_HELPER_PHONE_KEY) ?? ''
  const digits = raw.replace(/\D/g, '')
  return digits.length === 10 ? digits : ''
}

export function loadSimpleModePrefs(): SimpleModePrefs {
  return {
    mode: readChoice(SIMPLE_MODE_KEY, ALLOWED_MODE, 'off'),
    lang: readLang(),
    tapMode: readChoice(SIMPLE_TAP_KEY, ALLOWED_TAP, 'confident'),
    helperPhone: readHelperPhone(),
    practice: readChoice(SIMPLE_PRACTICE_KEY, ALLOWED_PRACTICE, 'off'),
  }
}

let current: SimpleModePrefs | null = null
const listeners = new Set<() => void>()

function snapshot(): SimpleModePrefs {
  if (!current) current = loadSimpleModePrefs()
  return current
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setSimpleModePref<K extends keyof SimpleModePrefs>(key: K, value: SimpleModePrefs[K]): void {
  const prev = snapshot()
  let nextValue = value
  if (key === 'helperPhone' && typeof value === 'string') {
    const digits = value.replace(/\D/g, '').slice(0, 10)
    nextValue = digits as SimpleModePrefs[K]
  }
  current = { ...prev, [key]: nextValue }

  const storageKeyMap: Record<keyof SimpleModePrefs, string> = {
    mode: SIMPLE_MODE_KEY,
    lang: SIMPLE_LANG_KEY,
    tapMode: SIMPLE_TAP_KEY,
    helperPhone: SIMPLE_HELPER_PHONE_KEY,
    practice: SIMPLE_PRACTICE_KEY,
  }

  try {
    const storage = getStorage()
    if (storage) {
      if (nextValue === null || nextValue === '') {
        storage.removeItem(storageKeyMap[key])
      } else {
        storage.setItem(storageKeyMap[key], String(nextValue))
      }
    }
  } catch {
    // Private mode or blocked storage: keep choice in memory for this visit.
  }

  listeners.forEach((l) => l())
}

/** Test helper: clear in-memory cache so the next read comes from localStorage again. */
export function resetSimpleModeForTest(): void {
  current = null
}

export function getSimpleModeSnapshot(): SimpleModePrefs {
  return snapshot()
}

export function useSimpleMode() {
  const prefs = useSyncExternalStore(subscribe, snapshot, snapshot)
  const setPref = useCallback(
    <K extends keyof SimpleModePrefs>(key: K, value: SimpleModePrefs[K]) => setSimpleModePref(key, value),
    [],
  )
  return {
    prefs,
    isSimpleMode: prefs.mode === 'on',
    isPractice: prefs.practice === 'on',
    setPref,
    turnOn: useCallback(() => setSimpleModePref('mode', 'on'), []),
    turnOff: useCallback(() => setSimpleModePref('mode', 'off'), []),
  }
}
