import { useEffect, useSyncExternalStore } from 'react'
import { PHRASES, type Lang, type PhraseKey } from './phrases'
import { VOICE_PACKS } from './packs.generated'

/**
 * Voice packs: every line of Simple Mode recorded in each language (tools/make_voice_packs.py), one file per language.
 * A phone with no voice for the chosen language downloads that language's pack once and keeps it, so lines are
 * spoken offline too. Lines with a number are joined from clips: "₹5,250 came" is t5000 + n200 + n50 + rupees + came.
 */

const CACHE_NAME = 'simple-voice-packs'
const MAX_IN_MEMORY = 2

export type PackState =
  | { status: 'none' }
  | { status: 'downloading'; progress: number }
  | { status: 'ready' }
  | { status: 'failed' }

interface Pack {
  data: Uint8Array<ArrayBuffer>
  clips: Record<string, [number, number]>
}

const NONE: PackState = { status: 'none' }
const packs = new Map<Lang, Pack>()
const states = new Map<Lang, PackState>()
const inFlight = new Map<Lang, Promise<void>>()
const listeners = new Set<() => void>()

function setState(lang: Lang, state: PackState): void {
  states.set(lang, state)
  listeners.forEach((l) => l())
}

export function onPacksChange(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function packReady(lang: Lang): boolean {
  return packs.has(lang)
}

/** The pack for this language could not be downloaded (offline, or the server failed). */
export function packFailed(lang: Lang): boolean {
  return states.get(lang)?.status === 'failed'
}

/**
 * Waits, up to `ms`, for the language's pack: just after a language change it is still being read from the phone or
 * downloaded. Says whether it is ready.
 */
export async function packWithin(lang: Lang, ms: number): Promise<boolean> {
  if (packs.has(lang)) return true
  if (!audioSupported()) return false
  let timer: ReturnType<typeof setTimeout> | undefined
  await Promise.race([
    loadPack(lang, { download: true }),
    new Promise<void>((resolve) => {
      timer = setTimeout(resolve, ms)
    }),
  ])
  clearTimeout(timer)
  return packs.has(lang)
}

/** Whether the pack for this language is on the phone, coming down (with how far), or not there. */
export function usePackState(lang: Lang): PackState {
  return useSyncExternalStore(
    onPacksChange,
    () => states.get(lang) ?? NONE,
    () => NONE,
  )
}

/** Reads a pack file: a 4-byte header length, a JSON header with each clip's place, then the clips. */
export function parsePack(buf: ArrayBuffer): Pack {
  const view = new DataView(buf)
  const headerLen = view.getUint32(0, true)
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, headerLen))) as {
    v: number
    clips: Record<string, [number, number]>
  }
  if (header.v !== 1 || typeof header.clips !== 'object') throw new Error('Unknown voice pack')
  const data = new Uint8Array(buf, 4 + headerLen)
  for (const [offset, length] of Object.values(header.clips)) {
    if (offset + length > data.length) throw new Error('Voice pack is cut short')
  }
  return { data, clips: header.clips }
}

function install(lang: Lang, pack: Pack): void {
  packs.delete(lang)
  packs.set(lang, pack)
  // Keep the packs in use; a pack is about 2 MB.
  while (packs.size > MAX_IN_MEMORY) {
    const oldest = packs.keys().next().value as Lang
    packs.delete(oldest)
    setState(oldest, NONE)
  }
  setState(lang, { status: 'ready' })
}

let mp3: boolean | undefined

/** Whether this phone's sound player can play the recordings (MP3). */
function audioSupported(): boolean {
  if (mp3 === undefined) {
    try {
      mp3 = typeof Audio !== 'undefined' && new Audio().canPlayType('audio/mpeg') !== ''
    } catch {
      mp3 = false
    }
  }
  return mp3
}

async function openCache(): Promise<Cache | null> {
  try {
    return typeof caches === 'undefined' ? null : await caches.open(CACHE_NAME)
  } catch {
    return null
  }
}

async function download(url: string, total: number, lang: Lang): Promise<ArrayBuffer> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Voice pack: ${res.status}`)
  if (!res.body) return res.arrayBuffer()
  const reader = res.body.getReader()
  const out = new Uint8Array(total)
  let received = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (received + value.length > total) throw new Error('Voice pack is larger than expected')
    out.set(value, received)
    received += value.length
    setState(lang, { status: 'downloading', progress: received / total })
  }
  if (received !== total) throw new Error('Voice pack is cut short')
  return out.buffer
}

/**
 * Makes the language's pack ready: from the phone's storage if it was downloaded before, else (with download) from the
 * server, then kept for next time. Does nothing on a phone that cannot play sound files.
 */
export function loadPack(lang: Lang, { download: allowDownload }: { download: boolean }): Promise<void> {
  if (packs.has(lang) || !audioSupported()) return Promise.resolve()
  const running = inFlight.get(lang)
  if (running) return running
  const { url, bytes } = VOICE_PACKS[lang]

  const job = (async () => {
    const cache = await openCache()
    try {
      const hit = await cache?.match(url)
      if (hit) {
        install(lang, parsePack(await hit.arrayBuffer()))
        return
      }
    } catch {
      // A damaged copy: download it again below.
    }
    if (!allowDownload) return
    setState(lang, { status: 'downloading', progress: 0 })
    try {
      const buf = await download(url, bytes, lang)
      const pack = parsePack(buf)
      if (cache) {
        await cache.put(url, new Response(buf, { headers: { 'Content-Type': 'application/octet-stream' } }))
        // Older recordings of this language, from before an update.
        for (const req of await cache.keys()) {
          const path = new URL(req.url).pathname
          if (path.startsWith(`/voice/${lang}-`) && path !== url) await cache.delete(req)
        }
      }
      install(lang, pack)
    } catch {
      setState(lang, { status: 'failed' })
    }
  })().finally(() => inFlight.delete(lang))
  inFlight.set(lang, job)
  return job
}

/**
 * Makes the chosen language's pack ready: from the phone if it was downloaded before, else downloaded once. Always,
 * not only when the phone lists no voice: many phones list a Kannada or Telugu voice whose sound was never installed,
 * and then say nothing. Tries again when the phone comes back online.
 */
export function useVoicePack(lang: Lang | null): void {
  useEffect(() => {
    if (!lang) return
    const load = () => void loadPack(lang, { download: true })
    load()
    window.addEventListener('online', load)
    return () => window.removeEventListener('online', load)
  }, [lang])
}

// --- Which clips say a line ---------------------------------------------------------------------------------------

/** Clips that say a whole number the Indian way: crores, lakhs, thousands, hundreds, then 0-99. */
export function numberClips(value: number): string[] {
  let n = Math.round(Math.abs(value))
  if (n === 0) return ['n0']
  const out: string[] = []
  const crores = Math.floor(n / 10_000_000)
  if (crores) {
    out.push(...numberClips(crores), 'w-crore')
    n %= 10_000_000
  }
  const lakhs = Math.floor(n / 100_000)
  if (lakhs) {
    out.push(`n${lakhs}`, 'w-lakh')
    n %= 100_000
  }
  const thousands = Math.floor(n / 1000)
  if (thousands) {
    out.push(`t${thousands * 1000}`)
    n %= 1000
  }
  const hundreds = Math.floor(n / 100)
  if (hundreds) {
    out.push(`n${hundreds * 100}`)
    n %= 100
  }
  if (n) out.push(`n${n}`)
  return out
}

/** An amount in paise, said in whole rupees. */
export function amountClips(paise: number): string[] {
  const rupees = Math.round(Math.abs(paise) / 100)
  return [...numberClips(rupees), rupees === 1 ? 'w-rupee' : 'w-rupees']
}

const VAR = /\{(\w+)\}/

/**
 * The clips that say this line from the language's pack, or null when the pack is not here or cannot say it (a name,
 * or any value that is not a number). A numeric {amount} is in paise.
 */
export function clipsForPhrase(lang: Lang, key: PhraseKey, vars?: Record<string, string | number>): string[] | null {
  const pack = packs.get(lang)
  const text = PHRASES[key]?.[lang]?.trim()
  if (!pack || !text) return null
  const parts = text.split(VAR)
  const ids: string[] = []
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) {
      if (parts[i].replace(/^[\s,.]+|[\s,.]+$/g, '')) ids.push(parts.length === 1 ? key : `${key}#${i / 2}`)
      continue
    }
    const value = vars?.[parts[i]]
    if (typeof value !== 'number' || !Number.isFinite(value)) return null
    ids.push(...(parts[i] === 'amount' ? amountClips(value) : numberClips(value)))
  }
  return ids.length > 0 && ids.every((id) => id in pack.clips) ? ids : null
}

// --- Playing ------------------------------------------------------------------------------------------------------

/*
 * One <audio> player for every line. A line is its clips joined into one MP3 (the clips are plain MP3 frames, so they
 * join end to end). Not Web Audio: on iPhones Web Audio is silent with the ring switch on, and it stops after the
 * phone's own voice speaks (the language picker's hellos), so lines went silent now and then. An <audio> player
 * plays like a video's sound, and once it has played from a tap it may play later lines too.
 */

let el: HTMLAudioElement | null = null
let unlocked = false
let silentUrl: string | null = null

function player(): HTMLAudioElement | null {
  if (!el && audioSupported()) el = new Audio()
  return el
}

/** A tenth of a second of silence (WAV), to start the player inside a tap. */
function silence(): string {
  if (silentUrl) return silentUrl
  const samples = 800
  const b = new DataView(new ArrayBuffer(44 + samples))
  const text = (at: number, t: string) => [...t].forEach((ch, i) => b.setUint8(at + i, ch.charCodeAt(0)))
  text(0, 'RIFF')
  b.setUint32(4, 36 + samples, true)
  text(8, 'WAVEfmt ')
  b.setUint32(16, 16, true)
  b.setUint16(20, 1, true) // PCM
  b.setUint16(22, 1, true) // mono
  b.setUint32(24, 8000, true)
  b.setUint32(28, 8000, true)
  b.setUint16(32, 1, true)
  b.setUint16(34, 8, true)
  text(36, 'data')
  b.setUint32(40, samples, true)
  for (let i = 0; i < samples; i++) b.setUint8(44 + i, 128)
  silentUrl = URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' }))
  return silentUrl
}

type PlayResult = 'spoken' | 'stopped' | 'no-voice'

let playing: { token: number; url: string; resolve: (r: PlayResult) => void } | null = null
let turn = 0

/**
 * Call inside a tap: a phone lets a page start sound only from a tap, and a player that played once from a tap may
 * play later lines too (a line that first waits for its pack).
 */
export function primeAudio(): void {
  const a = player()
  if (!a || unlocked || playing) return
  a.src = silence()
  try {
    void a.play().then(
      () => {
        unlocked = true
      },
      () => undefined,
    )
  } catch {
    // ignore
  }
}

if (typeof window !== 'undefined') {
  // A tap on iPhones counts when the finger lifts.
  const prime = () => {
    if (packs.size > 0 || inFlight.size > 0) primeAudio()
  }
  window.addEventListener?.('touchend', prime, { capture: true, passive: true })
  window.addEventListener?.('click', prime, { capture: true })
}

function finish(token: number, result: PlayResult): void {
  const p = playing
  if (!p || p.token !== token) return
  playing = null
  URL.revokeObjectURL(p.url)
  p.resolve(result)
}

export function stopPackAudio(): void {
  turn++
  const p = playing
  if (!p) return
  try {
    el?.pause()
  } catch {
    // ignore
  }
  finish(p.token, 'stopped')
}

/** Whether lines can be played from a pack on this phone at all (it can play MP3). */
export function canPlayPacks(): boolean {
  return audioSupported()
}

/**
 * Plays the clips as one line. Call it inside the tap when it can be. Says 'stopped' when the next line cut it off or
 * the phone blocked the sound, 'no-voice' when the player could not play it.
 */
export function playClips(lang: Lang, ids: string[]): Promise<PlayResult> {
  const pack = packs.get(lang)
  const a = player()
  if (!pack || !a) return Promise.resolve('no-voice')
  stopPackAudio()
  const token = ++turn
  const parts = ids.map((id) => {
    const [offset, length] = pack.clips[id]
    return pack.data.subarray(offset, offset + length)
  })
  const url = URL.createObjectURL(new Blob(parts, { type: 'audio/mpeg' }))
  return new Promise<PlayResult>((resolve) => {
    playing = { token, url, resolve }
    a.onended = () => finish(token, 'spoken')
    a.onerror = () => finish(token, 'no-voice')
    a.src = url
    try {
      void a.play().then(
        () => {
          unlocked = true
        },
        (e: unknown) => finish(token, (e as Error)?.name === 'NotSupportedError' ? 'no-voice' : 'stopped'),
      )
    } catch {
      finish(token, 'no-voice')
    }
  })
}

/** For tests: put a pack in place as if it had been downloaded, or forget every pack. */
export function setPackForTest(lang: Lang, buf: ArrayBuffer | null): void {
  if (buf) install(lang, parsePack(buf))
  else {
    packs.clear()
    states.clear()
    inFlight.clear()
    el = null
    unlocked = false
    silentUrl = null
    mp3 = undefined
    playing = null
  }
}
