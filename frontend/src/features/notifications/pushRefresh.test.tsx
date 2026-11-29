import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { PushRefresh } from './PushRefresh'

describe('Push-triggered refresh (no polling)', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  test('a discount push refreshes discount data at once; other messages are ignored', () => {
    const sw = new EventTarget()
    vi.stubGlobal('navigator', { ...navigator, serviceWorker: sw })
    const qc = new QueryClient()
    const invalidate = vi.spyOn(qc, 'invalidateQueries')
    render(
      <QueryClientProvider client={qc}>
        <PushRefresh />
      </QueryClientProvider>,
    )

    sw.dispatchEvent(new MessageEvent('message', { data: { type: 'something-else' } }))
    sw.dispatchEvent(new MessageEvent('message', { data: { type: 'nivasos-push', tag: 'complaint-1' } }))
    expect(invalidate).not.toHaveBeenCalled()

    sw.dispatchEvent(new MessageEvent('message', { data: { type: 'nivasos-push', tag: 'discount-42' } }))
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['discount-requests'] })
  })
})
