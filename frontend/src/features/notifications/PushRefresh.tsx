import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'

/** Message the service worker posts to open copies of the app when a push arrives (public/push-sw.js). */
export interface PushMessage {
  type: 'nivasos-push'
  tag?: string
  url?: string
}

/**
 * Instead of polling: when a push notification arrives, refresh the data it is about right away. Without push
 * (not set up, or turned off on this device) screens still refresh whenever the app is opened or brought back to
 * the foreground, and when the connection returns (TanStack Query's focus / reconnect refetch).
 */
export function PushRefresh() {
  const queryClient = useQueryClient()
  useEffect(() => {
    const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined
    if (!sw) return
    const onMessage = (event: MessageEvent<PushMessage>) => {
      if (event.data?.type !== 'nivasos-push') return
      if (event.data.tag?.startsWith('discount-')) {
        void queryClient.invalidateQueries({ queryKey: ['discount-requests'] })
      }
    }
    sw.addEventListener('message', onMessage)
    return () => sw.removeEventListener('message', onMessage)
  }, [queryClient])
  return null
}
