import { useSyncExternalStore } from 'react'
import { getSimpleModeSnapshot } from '../simpleMode'
import { getPhraseText, type Lang, type PhraseKey } from './phrases'

export type { Lang, PhraseKey }

const BCP47: Record<Lang, string> = {
  kn: 'kn-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  en: 'en-IN',
}

let activeAudio: HTMLAudioElement | null = null
let voiceUnavailable = false
const listeners = new Set<() => void>()

function setVoiceUnavailable(next: boolean): void {
  if (voiceUnavailable !== next) {
    voiceUnavailable = next
    listeners.forEach((l) => l())
  }
}

export function useVoiceUnavailable(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => voiceUnavailable,
    () => false,
  )
}

export function stopSpeaking(): void {
  if (activeAudio) {
    try {
      activeAudio.pause()
      activeAudio.currentTime = 0
    } catch {
      // ignore
    }
    activeAudio = null
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel()
    } catch {
      // ignore
    }
  }
}

async function tryPlayClip(url: string): Promise<boolean> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return false
  try {
    const res = await fetch(url, { method: 'HEAD' })
    const ct = res.headers.get('content-type') ?? ''
    if (!res.ok || !ct.includes('audio')) return false
  } catch {
    return false
  }

  return new Promise<boolean>((resolve) => {
    try {
      const audio = new Audio(url)
      activeAudio = audio
      audio.onended = () => {
        if (activeAudio === audio) activeAudio = null
        resolve(true)
      }
      audio.onerror = () => {
        if (activeAudio === audio) activeAudio = null
        resolve(false)
      }
      const p = audio.play()
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (activeAudio === audio) activeAudio = null
          resolve(false)
        })
      }
    } catch {
      resolve(false)
    }
  })
}

function getVoicesReady(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return Promise.resolve([])
  const synth = window.speechSynthesis
  const initial = synth.getVoices()
  if (initial.length > 0) return Promise.resolve(initial)

  return new Promise<SpeechSynthesisVoice[]>((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      synth.removeEventListener?.('voiceschanged', finish)
      resolve(synth.getVoices())
    }
    synth.addEventListener?.('voiceschanged', finish)
    window.setTimeout(finish, 300)
  })
}

/** The phone's voice for this language: the Indian one first (en-IN over en-US), else any voice of the language. */
function pickVoice(voices: SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice | undefined {
  const exact = BCP47[lang].toLowerCase()
  const norm = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace('_', '-')
  return voices.find((v) => norm(v) === exact) ?? voices.find((v) => norm(v).startsWith(lang))
}

function hasVoiceNow(lang: Lang): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false
  try {
    return pickVoice(window.speechSynthesis.getVoices(), lang) !== undefined
  } catch {
    return false
  }
}

/**
 * Whether this phone can speak the language at all. Phones load their voices a moment after the page, so this
 * listens for them. With no voice, a tap has nothing to say, so taps act at once (no "tap twice").
 */
export function useHasVoice(lang: Lang): boolean {
  return useSyncExternalStore(
    (cb) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return () => {}
      const synth = window.speechSynthesis
      synth.addEventListener?.('voiceschanged', cb)
      return () => synth.removeEventListener?.('voiceschanged', cb)
    },
    () => hasVoiceNow(lang),
    () => false,
  )
}

async function speakWithSynthesis(text: string, lang: Lang): Promise<boolean> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    return false
  }
  const voices = await getVoicesReady()
  const matching = pickVoice(voices, lang)
  if (!matching) {
    return false
  }

  return new Promise<boolean>((resolve) => {
    try {
      const u = new SpeechSynthesisUtterance(text)
      u.lang = BCP47[lang]
      u.voice = matching
      u.rate = 0.92
      u.onend = () => resolve(true)
      u.onerror = () => resolve(false)
      window.speechSynthesis.speak(u)
    } catch {
      resolve(false)
    }
  })
}

export async function speakText(text: string, explicitLang?: Lang): Promise<void> {
  const lang: Lang = explicitLang ?? getSimpleModeSnapshot().lang ?? 'en'
  stopSpeaking()
  const ok = await speakWithSynthesis(text, lang)
  setVoiceUnavailable(!ok)
}

export async function speak(
  key: PhraseKey,
  vars?: Record<string, string | number>,
  explicitLang?: Lang,
): Promise<void> {
  const lang: Lang = explicitLang ?? getSimpleModeSnapshot().lang ?? 'en'
  stopSpeaking()

  if (!vars) {
    const clipPlayed = await tryPlayClip(`/simple/voice/${lang}/${key}.mp3`)
    if (clipPlayed) {
      setVoiceUnavailable(false)
      return
    }
  }

  const text = getPhraseText(key, lang, vars)
  const spoken = await speakWithSynthesis(text, lang)
  setVoiceUnavailable(!spoken)
}

const ONES = [
  '',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
]
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']

function twoDigits(n: number): string {
  if (n < 20) return ONES[n]
  const t = Math.floor(n / 10)
  const o = n % 10
  return o ? `${TENS[t]} ${ONES[o]}` : TENS[t]
}

function threeDigits(n: number): string {
  const h = Math.floor(n / 100)
  const rem = n % 100
  if (h && rem) return `${ONES[h]} hundred ${twoDigits(rem)}`
  if (h) return `${ONES[h]} hundred`
  return twoDigits(rem)
}

export function paiseToWords(paise: number): string {
  const rupees = Math.round(Math.abs(paise) / 100)
  if (rupees === 0) return 'zero rupees'

  const parts: string[] = []
  let rem = rupees

  const crores = Math.floor(rem / 10_000_000)
  if (crores > 0) {
    parts.push(`${threeDigits(crores)} crore`)
    rem %= 10_000_000
  }

  const lakhs = Math.floor(rem / 100_000)
  if (lakhs > 0) {
    parts.push(`${twoDigits(lakhs)} lakh`)
    rem %= 100_000
  }

  const thousands = Math.floor(rem / 1000)
  if (thousands > 0) {
    parts.push(`${twoDigits(thousands)} thousand`)
    rem %= 1000
  }

  if (rem > 0) {
    parts.push(threeDigits(rem))
  }

  const unit = rupees === 1 ? 'rupee' : 'rupees'
  return `${parts.join(' ')} ${unit}`
}

export async function sayAmount(paise: number): Promise<void> {
  const words = paiseToWords(paise)
  await speak('say-amount', { amount: words })
}
