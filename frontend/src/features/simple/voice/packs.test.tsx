import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest'
import { resetSimpleModeForTest, setSimpleModePref } from '../simpleMode'
import {
  amountClips,
  clipsForPhrase,
  loadPack,
  numberClips,
  parsePack,
  setPackForTest,
  usePackState,
} from './packs'
import { VOICE_PACKS } from './packs.generated'
import { installFakeAudio, type FakePlay } from '@/test/fakeAudio'
import { resetVoiceForTest, sayAmount, speak, stopSpeaking, useHasVoice, useVoiceUnavailable } from './speak'

/** A pack file as tools/make_voice_packs.py writes it, with 3 bytes per clip. */
function makePack(ids: string[]): ArrayBuffer {
  const clips: Record<string, [number, number]> = {}
  ids.forEach((id, i) => (clips[id] = [i * 3, 3]))
  const header = new TextEncoder().encode(JSON.stringify({ v: 1, lang: 'kn', clips }))
  const buf = new Uint8Array(4 + header.length + ids.length * 3)
  new DataView(buf.buffer).setUint32(0, header.length, true)
  buf.set(header, 4)
  ids.forEach((_, i) => buf.fill(i + 1, 4 + header.length + i * 3, 4 + header.length + i * 3 + 3))
  return buf.buffer
}

/** The bytes a line made of these clips (by their place in the pack) should have. */
function clipBytes(...places: number[]): number[] {
  return places.flatMap((i) => [i + 1, i + 1, i + 1])
}

let plays: FakePlay[] = []

const NUMBERS = [...Array.from({ length: 100 }, (_, n) => `n${n}`), 'n200', 'n500', 't5000', 't34000', 'w-lakh', 'w-crore', 'w-rupees', 'w-rupee']

describe('Voice packs', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSimpleModeForTest()
    resetVoiceForTest()
    plays = installFakeAudio()
  })

  afterEach(() => {
    stopSpeaking()
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  test('numbers are said the Indian way from clips', () => {
    expect(numberClips(0)).toEqual(['n0'])
    expect(numberClips(5250)).toEqual(['t5000', 'n200', 'n50'])
    expect(numberClips(1234567)).toEqual(['n12', 'w-lakh', 't34000', 'n500', 'n67'])
    expect(numberClips(150_000_000)).toEqual(['n15', 'w-crore'])
    expect(amountClips(525000)).toEqual(['t5000', 'n200', 'n50', 'w-rupees'])
    expect(amountClips(100)).toEqual(['n1', 'w-rupee'])
  })

  test('a line with a number is the number clips around the recorded words', () => {
    expect(clipsForPhrase('kn', 'paid-amount', { amount: 525000 })).toBeNull() // no pack yet
    setPackForTest('kn', makePack(['home', 'paid-amount#1', 'days-left#1', ...NUMBERS]))
    expect(clipsForPhrase('kn', 'home')).toEqual(['home'])
    // '{amount} ಬಂತು'
    expect(clipsForPhrase('kn', 'paid-amount', { amount: 525000 })).toEqual(['t5000', 'n200', 'n50', 'w-rupees', 'paid-amount#1'])
    expect(clipsForPhrase('kn', 'days-left', { days: 3 })).toEqual(['n3', 'days-left#1'])
    // Words the pack cannot say go to the phone voice.
    expect(clipsForPhrase('kn', 'paid-amount', { amount: '₹5,250' })).toBeNull()
    expect(clipsForPhrase('kn', 'back')).toBeNull()
  })

  test('a damaged pack file is refused', () => {
    const good = makePack(['home', 'back'])
    expect(() => parsePack(good.slice(0, good.byteLength - 1))).toThrow()
  })

  test('the pack downloads with progress, then the language has a voice', async () => {
    const file = makePack(['home'])
    const real = VOICE_PACKS.kn
    VOICE_PACKS.kn = { url: '/voice/kn-test.pack', bytes: file.byteLength }
    onTestFinished(() => {
      VOICE_PACKS.kn = real
    })
    const fetchMock = vi.fn(async () => new Response(file))
    vi.stubGlobal('fetch', fetchMock)

    const state = renderHook(() => usePackState('kn'))
    const voice = renderHook(() => useHasVoice('kn'))
    // No phone voice in tests, but the pack is on its way: taps keep speaking (they wait for it).
    expect(voice.result.current).toBe(true)
    await act(() => loadPack('kn', { download: true }))
    expect(fetchMock).toHaveBeenCalledWith('/voice/kn-test.pack')
    expect(state.result.current).toEqual({ status: 'ready' })
    expect(voice.result.current).toBe(true)
  })

  test('a pack that cannot be downloaded leaves the language without a voice', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })))
    const voice = renderHook(() => useHasVoice('te'))
    await act(() => loadPack('te', { download: true }))
    expect(voice.result.current).toBe(false)
  })

  test('just after a language change, a line waits for the pack and plays it', async () => {
    const phoneSpeak = vi.fn()
    // The phone lists a Telugu voice that says nothing: it must not be used.
    vi.stubGlobal('speechSynthesis', {
      getVoices: () => [{ lang: 'te-IN', name: 'Telugu' }],
      speak: phoneSpeak,
      cancel: vi.fn(),
    })
    vi.stubGlobal('SpeechSynthesisUtterance', class {})
    const file = makePack(['home', 'back'])
    const real = VOICE_PACKS.te
    VOICE_PACKS.te = { url: '/voice/te-test.pack', bytes: file.byteLength }
    onTestFinished(() => {
      VOICE_PACKS.te = real
    })
    let arrive: (r: Response) => void = () => undefined
    const fetchMock = vi.fn(() => new Promise<Response>((r) => (arrive = r)))
    vi.stubGlobal('fetch', fetchMock)
    setSimpleModePref('lang', 'en')
    setSimpleModePref('lang', 'te')

    const line = speak('home')
    await Promise.resolve()
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(plays).toHaveLength(0) // still loading
    arrive(new Response(file))
    await vi.waitFor(() => expect(plays).toHaveLength(1))
    expect(await plays[0].bytes()).toEqual(clipBytes(0))
    plays[0].end()
    await line
    expect(phoneSpeak).not.toHaveBeenCalled()
  })

  test('a line still waiting for its pack is dropped when a newer line is asked for', async () => {
    const file = makePack(['home', 'back'])
    const real = VOICE_PACKS.kn
    VOICE_PACKS.kn = { url: '/voice/kn-test.pack', bytes: file.byteLength }
    onTestFinished(() => {
      VOICE_PACKS.kn = real
    })
    let arrive: (r: Response) => void = () => undefined
    const fetchMock = vi.fn(() => new Promise<Response>((r) => (arrive = r)))
    vi.stubGlobal('fetch', fetchMock)
    setSimpleModePref('lang', 'kn')

    const first = speak('home')
    const second = speak('back')
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    arrive(new Response(file))
    await first
    await vi.waitFor(() => expect(plays).toHaveLength(1))
    expect(await plays[0].bytes()).toEqual(clipBytes(1)) // only "back" played
    plays[0].end()
    await second
    expect(plays).toHaveLength(1)
  })

  test('without download, nothing is fetched when the pack is not on the phone', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await loadPack('te', { download: false })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('speak() plays the recorded line instead of the phone voice', async () => {
    const phoneSpeak = vi.fn()
    vi.stubGlobal('speechSynthesis', { getVoices: () => [], speak: phoneSpeak, cancel: vi.fn() })
    vi.stubGlobal('SpeechSynthesisUtterance', class {})
    setSimpleModePref('lang', 'kn')
    const ids = ['home', 'say-amount#0', ...NUMBERS]
    setPackForTest('kn', makePack(ids))
    const unavailable = renderHook(() => useVoiceUnavailable())

    const done = sayAmount(525000)
    // One sound: the clips joined in order (5000, 200, 50, rupees).
    await vi.waitFor(() => expect(plays).toHaveLength(1))
    const at = (id: string) => ids.indexOf(id)
    expect(await plays[0].bytes()).toEqual(clipBytes(at('t5000'), at('n200'), at('n50'), at('w-rupees')))
    plays[0].end()
    await done
    expect(phoneSpeak).not.toHaveBeenCalled()
    expect(unavailable.result.current).toBe(false)
  })

  test('a new line cuts off the one playing', async () => {
    setSimpleModePref('lang', 'kn')
    setPackForTest('kn', makePack(['home', 'back']))
    const first = speak('home')
    await vi.waitFor(() => expect(plays).toHaveLength(1))
    const second = speak('back')
    await expect(first).resolves.toBeUndefined()
    await vi.waitFor(() => expect(plays).toHaveLength(2))
    plays[1].end()
    await second
  })
})
