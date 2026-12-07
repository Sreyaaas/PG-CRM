import { useSyncExternalStore } from 'react'
import { getSimpleModeSnapshot } from '../simpleMode'
import {
  canPlayPacks,
  clipsForPhrase,
  onPacksChange,
  packFailed,
  packReady,
  packWithin,
  playClips,
  primeAudio,
  setPackForTest,
  stopPackAudio,
} from './packs'
import { getPhraseText, type Lang, type PhraseKey } from './phrases'

export type { Lang, PhraseKey }

const BCP47: Record<Lang, string> = {
  kn: 'kn-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  en: 'en-IN',
}

let voiceUnavailable = false
const listeners = new Set<() => void>()

function setVoiceUnavailable(next: boolean): void {
  if (voiceUnavailable !== next) {
    voiceUnavailable = next
    listeners.forEach((l) => l())
  }
}

/** The chosen language could not be spoken on the last try (the speaker button shows a muted mark). */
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

function synth(): SpeechSynthesis | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    return null
  }
  return window.speechSynthesis
}

/** Languages the phone said it cannot speak when we tried (some phones list no voices at all). */
const failedLangs = new Set<Lang>()
const voiceListeners = new Set<() => void>()
const notifyVoices = () => voiceListeners.forEach((l) => l())
// A voice pack arriving gives the language a voice.
onPacksChange(notifyVoices)

// Phones load their voices a moment after the page and only once something asks, so ask at once; some never send
// "voiceschanged", so look again a few times. Also, a phone only lets a page speak from a tap: the first touch
// anywhere speaks nothing, which unlocks speech for the lines said later on their own (an amount, a summary).
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    window.speechSynthesis.getVoices()
    window.speechSynthesis.addEventListener?.('voiceschanged', notifyVoices)
  } catch {
    // ignore
  }
  for (const ms of [300, 1000, 3000]) window.setTimeout(notifyVoices, ms)
  const unlock = () => {
    const s = synth()
    if (!s) return
    try {
      const u = new SpeechSynthesisUtterance('')
      u.volume = 0
      s.speak(u)
    } catch {
      // ignore
    }
  }
  window.addEventListener?.('pointerdown', unlock, { once: true, capture: true })
}

/** The phone's voice for this language: the Indian one first (en-IN over en-US), else any voice of the language. */
function pickVoice(voices: SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice | undefined {
  const exact = BCP47[lang].toLowerCase()
  const norm = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace('_', '-')
  return voices.find((v) => norm(v) === exact) ?? voices.find((v) => norm(v).startsWith(lang))
}

/** Whether the phone itself has a voice for the language (packs aside). */
function phoneHasVoiceNow(lang: Lang): boolean {
  const s = synth()
  if (!s || failedLangs.has(lang)) return false
  try {
    const voices = s.getVoices()
    // Not loaded yet: the phone may still speak the language by its code, so try.
    if (voices.length === 0) return true
    return pickVoice(voices, lang) !== undefined
  } catch {
    return false
  }
}

function hasVoiceNow(lang: Lang): boolean {
  return (packReady(lang) && canPlayPacks()) || phoneHasVoiceNow(lang)
}

/**
 * For the chosen language: its pack is on the phone or on its way (just after a language change it is still loading),
 * so taps keep speaking instead of acting at once.
 */
function chosenHasVoiceNow(lang: Lang): boolean {
  return (canPlayPacks() && !packFailed(lang)) || phoneHasVoiceNow(lang)
}

function subscribeVoices(cb: () => void): () => void {
  voiceListeners.add(cb)
  return () => voiceListeners.delete(cb)
}

/**
 * Whether this phone can speak the language, with its own voice or a downloaded voice pack. With no voice, a tap has nothing to say, so taps act at once (no "tap
 * twice") and the speaker shows it is muted.
 */
export function useHasVoice(lang: Lang): boolean {
  return useSyncExternalStore(subscribeVoices, () => chosenHasVoiceNow(lang), () => false)
}

type SpeakResult = 'spoken' | 'no-voice' | 'stopped'

/** How long a line waits for its language's pack (read from the phone, or the end of a download). */
const PACK_WAIT_MS = 6000

// Held until it ends: Chrome can throw away a playing line nobody holds, and then it never says it ended.
let current: SpeechSynthesisUtterance | null = null
// Counts lines asked for: a line that waited for its pack does not play once a newer line was asked for.
let lineSeq = 0

export function stopSpeaking(): void {
  lineSeq++
  stopPackAudio()
  const s = synth()
  if (!s || !current) return
  try {
    // Cancel only our own line that is still playing: on some phones a cancel just before speak drops the new line.
    current = null
    s.cancel()
  } catch {
    // ignore
  }
}

/**
 * Starts speaking at once, inside the tap that asked for it: a phone blocks speech that starts after a wait. Uses the
 * phone's voice for the language; if the voices are not loaded yet, the language code picks one.
 */
function speakNow(text: string, lang: Lang): Promise<SpeakResult> {
  const s = synth()
  if (!s || failedLangs.has(lang)) return Promise.resolve('no-voice')
  let voices: SpeechSynthesisVoice[] = []
  try {
    voices = s.getVoices()
  } catch {
    // ignore
  }
  const voice = pickVoice(voices, lang)
  if (voices.length > 0 && !voice) return Promise.resolve('no-voice')

  return new Promise<SpeakResult>((resolve) => {
    try {
      const u = new SpeechSynthesisUtterance(text)
      u.lang = BCP47[lang]
      if (voice) u.voice = voice
      u.rate = 0.92
      current = u
      const done = (r: SpeakResult) => {
        if (current === u) current = null
        resolve(r)
      }
      u.onend = () => done('spoken')
      u.onerror = (e: Event) => {
        const err = (e as SpeechSynthesisErrorEvent).error
        if (err === 'language-unavailable' || err === 'voice-unavailable') {
          failedLangs.add(lang)
          notifyVoices()
          done('no-voice')
        } else {
          // Stopped by the next line, or blocked because no tap started it: the voice itself is fine.
          done('stopped')
        }
      }
      s.resume?.()
      s.speak(u)
    } catch {
      resolve('no-voice')
    }
  })
}

function report(result: SpeakResult, lang: Lang): void {
  // The muted mark is about the language the person chose, not the hellos of the language picker.
  if (lang !== (getSimpleModeSnapshot().lang ?? 'en')) return
  if (result === 'spoken') setVoiceUnavailable(false)
  if (result === 'no-voice') setVoiceUnavailable(true)
}

export async function speakText(text: string, explicitLang?: Lang): Promise<void> {
  const lang: Lang = explicitLang ?? getSimpleModeSnapshot().lang ?? 'en'
  stopSpeaking()
  report(await speakNow(text, lang), lang)
}

/**
 * Says a line in the chosen language: from the voice pack when it is on the phone (recorded, and it can say numbers
 * in the language), else with the phone's own voice. A numeric {amount} is in paise.
 */
export async function speak(
  key: PhraseKey,
  vars?: Record<string, string | number>,
  explicitLang?: Lang,
): Promise<void> {
  const chosen: Lang = getSimpleModeSnapshot().lang ?? 'en'
  const lang: Lang = explicitLang ?? chosen
  stopSpeaking()
  const mine = lineSeq
  if (canPlayPacks()) {
    // Start the sound player now, inside the tap: after a wait the phone would block it.
    primeAudio()
    // Just after a language change its pack is still loading: wait for it rather than fall back to the phone's voice,
    // which for Kannada or Telugu is often silent.
    if (lang === chosen && !packReady(lang)) await packWithin(lang, PACK_WAIT_MS)
    if (mine !== lineSeq) return
  }
  const clips = canPlayPacks() ? clipsForPhrase(lang, key, vars) : null
  if (clips) {
    const result = await playClips(lang, clips)
    if (result !== 'no-voice') {
      report(result, lang)
      return
    }
  }
  const amount = vars?.amount
  const phoneVars = typeof amount === 'number' ? { ...vars, amount: paiseToWords(amount) } : vars
  report(await speakNow(getPhraseText(key, lang, phoneVars), lang), lang)
}

/** Whether the phone can speak this language right now (the language picker says hello only in those). */
export function canSpeak(lang: Lang): boolean {
  return hasVoiceNow(lang)
}

/** For tests: forget what the phone said it cannot speak. */
export function resetVoiceForTest(): void {
  setPackForTest('en', null)
  failedLangs.clear()
  voiceUnavailable = false
  current = null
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
  await speak('say-amount', { amount: paise })
}
