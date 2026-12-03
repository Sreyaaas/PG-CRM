import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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

  test('[SM-01/AC2] tapping SimpleToggle turns it on; its Exit button asks first when there is a confirm screen', () => {
    const askToLeave = vi.fn()
    const { rerender } = render(<SimpleToggle onExit={askToLeave} />)

    fireEvent.click(screen.getByTestId('simple-mode-enter'))
    expect(getSimpleModeSnapshot().mode).toBe('on')

    rerender(<SimpleToggle onExit={askToLeave} />)
    fireEvent.click(screen.getByTestId('simple-mode-exit'))
    expect(askToLeave).toHaveBeenCalledTimes(1)
    expect(getSimpleModeSnapshot().mode).toBe('on') // the confirm screen decides

    rerender(<SimpleToggle />)
    fireEvent.click(screen.getByTestId('simple-mode-exit'))
    expect(getSimpleModeSnapshot().mode).toBe('off') // no confirm screen: one tap
  })
})
