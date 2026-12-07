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
  data: Uint8Array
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
    decoded.clear()
    setState(oldest, NONE)
  }
  setState(lang, { status: 'ready' })
}

function audioSupported(): boolean {
  return typeof window !== 'undefined' && audioContextClass() !== undefined
}

function audioContextClass(): typeof AudioContext | undefined {
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }
  return w.AudioContext ?? w.webkitAudioContext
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

let ctx: AudioContext | null = null
const decoded = new Map<string, AudioBuffer>()
const MAX_DECODED = 80

function audioContext(): AudioContext | null {
  if (ctx) return ctx
  const AC = audioContextClass()
  if (!AC) return null
  try {
    ctx = new AC()
  } catch {
    return null
  }
  // iPhones keep page sound quiet when the silent switch is on, unless it is marked as playback (Safari 17+).
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
    if (session) session.type = 'playback'
  } catch {
    // ignore
  }
  return ctx
}

/** A phone lets a page start sound only from a tap; once started, the sound stays allowed. */
function wake(c: AudioContext): void {
  if (c.state === 'running') return
  void c.resume().catch(() => undefined)
  try {
    // iPhones also want something played inside the tap.
    const src = c.createBufferSource()
    src.buffer = c.createBuffer(1, 1, 22050)
    src.connect(c.destination)
    src.start(0)
  } catch {
    // ignore
  }
}

/** Starts the sound player inside the tap, so a line can still play after waiting for its pack. */
export function primeAudio(): void {
  if (!audioSupported()) return
  const c = audioContext()
  if (c) wake(c)
}

if (typeof window !== 'undefined') {
  window.addEventListener?.(
    'pointerdown',
    () => {
      if (packs.size > 0) {
        const c = audioContext()
        if (c) wake(c)
      }
    },
    { capture: true },
  )
}

/** Cuts the encoder's quiet start and end so joined clips (numbers) run on without gaps. */
function trimmed(c: AudioContext, buf: AudioBuffer): AudioBuffer {
  const ch = buf.getChannelData(0)
  let peak = 0
  for (let i = 0; i < ch.length; i++) peak = Math.max(peak, Math.abs(ch[i]))
  const threshold = Math.max(0.003, peak * 0.02)
  let start = 0
  while (start < ch.length && Math.abs(ch[start]) < threshold) start++
  let end = ch.length - 1
  while (end > start && Math.abs(ch[end]) < threshold) end--
  start = Math.max(0, start - Math.round(buf.sampleRate * 0.02))
  end = Math.min(ch.length, end + Math.round(buf.sampleRate * 0.05))
  if (end - start <= 0 || (start === 0 && end === ch.length)) return buf
  const out = c.createBuffer(1, end - start, buf.sampleRate)
  out.copyToChannel(ch.slice(start, end), 0)
  return out
}

async function decodeClip(c: AudioContext, lang: Lang, pack: Pack, id: string): Promise<AudioBuffer> {
  const cacheKey = `${lang}:${id}`
  const hit = decoded.get(cacheKey)
  if (hit) {
    decoded.delete(cacheKey)
    decoded.set(cacheKey, hit)
    return hit
  }
  const [offset, length] = pack.clips[id]
  // decodeAudioData takes the bytes over, so give it a copy.
  const bytes = pack.data.slice(offset, offset + length).buffer
  const buf = trimmed(c, await c.decodeAudioData(bytes))
  decoded.set(cacheKey, buf)
  if (decoded.size > MAX_DECODED) decoded.delete(decoded.keys().next().value as string)
  return buf
}

type PlayResult = 'spoken' | 'stopped' | 'no-voice'

let playing: { sources: AudioBufferSourceNode[]; resolve: (r: PlayResult) => void } | null = null
let turn = 0

export function stopPackAudio(): void {
  turn++
  const p = playing
  playing = null
  if (!p) return
  for (const s of p.sources) {
    try {
      s.stop()
    } catch {
      // not started yet
    }
  }
  p.resolve('stopped')
}

/** Whether lines can be played from a pack on this phone at all (a sound player exists). */
export function canPlayPacks(): boolean {
  return audioSupported()
}

/**
 * Plays the clips one after another. Call it inside the tap: it wakes the sound player first, before any wait.
 * Says 'stopped' when the next line cut it off or the phone blocked the sound.
 */
export async function playClips(lang: Lang, ids: string[]): Promise<PlayResult> {
  const pack = packs.get(lang)
  const c = audioContext()
  if (!pack || !c) return 'no-voice'
  wake(c)
  const mine = ++turn
  let buffers: AudioBuffer[]
  try {
    buffers = await Promise.all(ids.map((id) => decodeClip(c, lang, pack, id)))
  } catch {
    return 'no-voice'
  }
  if (mine !== turn) return 'stopped'
  if (c.state !== 'running') {
    try {
      await c.resume()
    } catch {
      return 'stopped'
    }
    // The state changed during the wait, which TypeScript cannot see.
    if (mine !== turn || (c.state as AudioContextState) !== 'running') return 'stopped'
  }

  return new Promise<PlayResult>((resolve) => {
    const sources: AudioBufferSourceNode[] = []
    let at = c.currentTime + 0.02
    for (const buf of buffers) {
      const src = c.createBufferSource()
      src.buffer = buf
      src.connect(c.destination)
      src.start(at)
      at += buf.duration + 0.04
      sources.push(src)
    }
    const entry = { sources, resolve }
    playing = entry
    sources[sources.length - 1].onended = () => {
      if (playing !== entry) return
      playing = null
      resolve('spoken')
    }
  })
}

/** For tests: put a pack in place as if it had been downloaded, or forget every pack. */
export function setPackForTest(lang: Lang, buf: ArrayBuffer | null): void {
  if (buf) install(lang, parsePack(buf))
  else {
    packs.clear()
    states.clear()
    decoded.clear()
    inFlight.clear()
    ctx = null
    playing = null
  }
}
