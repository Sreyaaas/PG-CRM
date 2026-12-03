import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import {
  getSimpleModeSnapshot,
  loadSimpleModePrefs,
  resetSimpleModeForTest,
  setSimpleModePref,
  SIMPLE_HELPER_PHONE_KEY,
  SIMPLE_LANG_KEY,
  SIMPLE_MODE_KEY,
  SIMPLE_PRACTICE_KEY,
  SIMPLE_TAP_KEY,
} from './simpleMode'
import { SimpleToggle } from './SimpleToggle'

describe('SM-01 Simple Mode switch and storage', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSimpleModeForTest()
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  test('[SM-01/AC1,AC4] stores prefs in localStorage, survives reload, and works when storage is blocked', () => {
    setSimpleModePref('mode', 'on')
    setSimpleModePref('lang', 'kn')
    setSimpleModePref('tapMode', 'confident')
    setSimpleModePref('helperPhone', '9876543210')
    setSimpleModePref('practice', 'on')

    expect(localStorage.getItem(SIMPLE_MODE_KEY)).toBe('on')
    expect(localStorage.getItem(SIMPLE_LANG_KEY)).toBe('kn')
    expect(localStorage.getItem(SIMPLE_TAP_KEY)).toBe('confident')
    expect(localStorage.getItem(SIMPLE_HELPER_PHONE_KEY)).toBe('9876543210')
    expect(localStorage.getItem(SIMPLE_PRACTICE_KEY)).toBe('on')

    // Simulate reload by clearing in-memory cache
    resetSimpleModeForTest()
    const reloaded = loadSimpleModePrefs()
    expect(reloaded).toEqual({
      mode: 'on',
      lang: 'kn',
      tapMode: 'confident',
      helperPhone: '9876543210',
      practice: 'on',
    })

    // Simulate blocked storage
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    resetSimpleModeForTest()
    expect(loadSimpleModePrefs().mode).toBe('off')
    setSimpleModePref('mode', 'on')
    expect(getSimpleModeSnapshot().mode).toBe('on')
  })

  test('[SM-01/AC2,AC3] tapping SimpleToggle turns it on, and turning it off needs a 2-second hold', () => {
    vi.useFakeTimers()
    render(<SimpleToggle />)

    const enterBtn = screen.getByTestId('simple-mode-enter')
    fireEvent.click(enterBtn)
    expect(getSimpleModeSnapshot().mode).toBe('on')

    const exitBtn = screen.getByTestId('simple-mode-exit')

    // Release early (1s) -> still on
    fireEvent.pointerDown(exitBtn)
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    fireEvent.pointerUp(exitBtn)
    expect(getSimpleModeSnapshot().mode).toBe('on')

    // Hold full 2s -> turns off
    fireEvent.pointerDown(exitBtn)
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(getSimpleModeSnapshot().mode).toBe('off')
  })
})
