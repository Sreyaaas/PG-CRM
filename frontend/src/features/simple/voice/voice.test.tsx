import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { getSimpleModeSnapshot, resetSimpleModeForTest, setSimpleModePref } from '../simpleMode'
import { LanguagePicker } from './LanguagePicker'
import { getPhraseText } from './phrases'
import { paiseToWords, sayAmount, speak, stopSpeaking } from './speak'
import { useTapAction } from './useTapAction'

function TapProbe({ onAction }: { onAction: () => void }) {
  const { primed, handleTap } = useTapAction('collect-rent', onAction)
  return (
    <button type="button" data-testid="probe" data-primed={String(primed)} onClick={handleTap}>
      Tap
    </button>
  )
}

describe('SM-03 Voice', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSimpleModeForTest()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })))
  })

  afterEach(() => {
    stopSpeaking()
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  test('[SM-03/AC1] speak() tries recorded clip, then speechSynthesis with matching lang, else gives up quietly', async () => {
    const speakMock = vi.fn()
    const cancelMock = vi.fn()
    class MockUtterance {
      text: string
      lang = ''
      voice: unknown = null
      rate = 1
      onend: (() => void) | null = null
      onerror: (() => void) | null = null
      constructor(t: string) {
        this.text = t
      }
    }
    vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance)
    vi.stubGlobal('speechSynthesis', {
      getVoices: () => [{ lang: 'en-IN', name: 'English India' }],
      speak: (u: MockUtterance) => {
        speakMock(u)
        u.onend?.()
      },
      cancel: cancelMock,
    })

    setSimpleModePref('lang', 'en')
    await speak('home')
    expect(speakMock).toHaveBeenCalledTimes(1)
    expect(speakMock.mock.calls[0][0].lang).toBe('en-IN')

    // Missing voice for Kannada -> gives up quietly without throwing
    setSimpleModePref('lang', 'kn')
    await expect(speak('home')).resolves.toBeUndefined()
    expect(speakMock).toHaveBeenCalledTimes(1)
  })

  test('[SM-03/AC2] sayAmount(850000) says eight thousand five hundred rupees and uses Indian grouping for lakhs', async () => {
    expect(paiseToWords(850000)).toBe('eight thousand five hundred rupees')
    expect(paiseToWords(12500000)).toBe('one lakh twenty five thousand rupees')

    const spoken: string[] = []
    class MockUtterance {
      text: string
      lang = ''
      voice: unknown = null
      rate = 1
      onend: (() => void) | null = null
      constructor(t: string) {
        this.text = t
      }
    }
    vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance)
    vi.stubGlobal('speechSynthesis', {
      getVoices: () => [{ lang: 'en-IN', name: 'English India' }],
      speak: (u: MockUtterance) => {
        spoken.push(u.text)
        u.onend?.()
      },
      cancel: vi.fn(),
    })

    setSimpleModePref('lang', 'en')
    await sayAmount(850000)
    expect(spoken[0]).toBe('eight thousand five hundred rupees')
  })

  test('[SM-03/AC3] empty translations fall back to English', () => {
    expect(getPhraseText('no-voice', 'kn')).toBe('This phone has no voice for this language')
    expect(getPhraseText('days-left', 'hi', { days: 4 })).toBe('4 दिन बाकी')
  })

  test('[SM-03/AC4] language picker stores the chosen language', () => {
    const onPicked = vi.fn()
    render(<LanguagePicker onPicked={onPicked} />)
    fireEvent.click(screen.getByTestId('lang-kn'))
    expect(getSimpleModeSnapshot().lang).toBe('kn')
    expect(onPicked).toHaveBeenCalledWith('kn')
  })

  test('[SM-03/AC5] learning mode needs two taps within 3 s; confident mode acts on one tap', () => {
    vi.useFakeTimers()
    vi.stubGlobal('speechSynthesis', { getVoices: () => [{ lang: 'en-IN', name: 'English India' }], cancel: vi.fn(), speak: vi.fn() })
    const onAction = vi.fn()
    setSimpleModePref('tapMode', 'learning')

    render(<TapProbe onAction={onAction} />)
    const btn = screen.getByTestId('probe')

    fireEvent.click(btn)
    expect(onAction).not.toHaveBeenCalled()
    expect(btn.dataset.primed).toBe('true')

    fireEvent.click(btn)
    expect(onAction).toHaveBeenCalledTimes(1)

    // Confident mode: single tap acts
    act(() => {
      setSimpleModePref('tapMode', 'confident')
    })
    fireEvent.click(btn)
    expect(onAction).toHaveBeenCalledTimes(2)
  })
  test('with no voice on the phone for the language, one tap acts and nothing is outlined', () => {
    vi.stubGlobal('speechSynthesis', { getVoices: () => [{ lang: 'en-US', name: 'US' }], cancel: vi.fn(), speak: vi.fn() })
    setSimpleModePref('lang', 'kn')
    setSimpleModePref('tapMode', 'learning')
    const onAction = vi.fn()
    render(<TapProbe onAction={onAction} />)
    const btn = screen.getByTestId('probe')
    fireEvent.click(btn)
    expect(onAction).toHaveBeenCalledTimes(1)
    expect(btn.dataset.primed).toBe('false')
  })
})
