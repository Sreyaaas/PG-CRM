import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { CancelCountdown } from './CancelCountdown'
import { HoldToConfirm } from './HoldToConfirm'
import { NumberPad } from './NumberPad'
import { RoomPicker } from './RoomPicker'

function PadHarness({ maxLength }: { maxLength: number }) {
  const [val, setVal] = useState('')
  return (
    <div>
      <div data-testid="pad-value">{val}</div>
      <NumberPad value={val} onChange={setVal} maxLength={maxLength} />
    </div>
  )
}

describe('SM-05 Shared Simple Mode parts', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })))
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  test('[SM-05/AC1] HoldToConfirm fires only after a 1 s hold; releasing early does nothing', () => {
    vi.useFakeTimers()
    const onConfirm = vi.fn()
    render(<HoldToConfirm onConfirm={onConfirm} />)

    const btn = screen.getByTestId('hold-to-confirm')

    // Release at 500ms -> nothing
    fireEvent.pointerDown(btn)
    act(() => {
      vi.advanceTimersByTime(500)
    })
    fireEvent.pointerUp(btn)
    expect(onConfirm).not.toHaveBeenCalled()

    // Hold full 1000ms -> fires once
    fireEvent.pointerDown(btn)
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  test('[SM-05/AC2] CancelCountdown sends nothing if X is tapped before 0; sends exactly once at 0', () => {
    vi.useFakeTimers()
    const onSend = vi.fn()
    const onCancel = vi.fn()

    const { rerender } = render(<CancelCountdown seconds={5} onSend={onSend} onCancel={onCancel} />)

    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(screen.getByTestId('cancel-countdown-value')).toHaveTextContent('3')

    fireEvent.click(screen.getByTestId('cancel-countdown-stop'))
    expect(onCancel).toHaveBeenCalledTimes(1)

    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(onSend).not.toHaveBeenCalled()

    // Now let it reach 0
    rerender(<CancelCountdown key="second" seconds={3} onSend={onSend} onCancel={onCancel} />)
    act(() => {
      vi.advanceTimersByTime(3000)
    })
    expect(onSend).toHaveBeenCalledTimes(1)
  })

  test('[SM-05/AC3] NumberPad gives digits only, caps the length, and has a big backspace', () => {
    render(<PadHarness maxLength={4} />)

    fireEvent.click(screen.getByTestId('numpad-1'))
    fireEvent.click(screen.getByTestId('numpad-2'))
    fireEvent.click(screen.getByTestId('numpad-3'))
    fireEvent.click(screen.getByTestId('numpad-4'))
    fireEvent.click(screen.getByTestId('numpad-5'))
    expect(screen.getByTestId('pad-value')).toHaveTextContent('1234')

    fireEvent.click(screen.getByTestId('numpad-backspace'))
    expect(screen.getByTestId('pad-value')).toHaveTextContent('123')
  })

  test('[SM-05/AC4] Pickers show at most 6 items and a More button for next page', () => {
    const rooms = Array.from({ length: 8 }, (_, i) => ({
      id: `r-${i + 1}`,
      label: String(101 + i),
    }))
    render(<RoomPicker rooms={rooms} onSelect={vi.fn()} />)

    expect(screen.getAllByTestId(/^pick-room-/)).toHaveLength(6)
    expect(screen.getByTestId('pick-room-101')).toBeInTheDocument()
    expect(screen.queryByTestId('pick-room-107')).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId('picker-more'))
    expect(screen.getAllByTestId(/^pick-room-/)).toHaveLength(2)
    expect(screen.getByTestId('pick-room-107')).toBeInTheDocument()
    expect(screen.getByTestId('pick-room-108')).toBeInTheDocument()
  })
})
