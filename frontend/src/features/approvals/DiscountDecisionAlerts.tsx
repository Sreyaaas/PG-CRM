import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { useToast } from '@/components/Toast'
import { useAuth } from '@/features/auth/AuthContext'
import { formatINR } from '@/lib/money'
import { myDiscountsKey } from './useDiscountRequests'

const seenKey = (userId: string) => `pgcrm_discount_seen_${userId}`

function loadSeen(userId: string): Record<string, string> | null {
  try {
    const raw = window.localStorage.getItem(seenKey(userId))
    return raw ? (JSON.parse(raw) as Record<string, string>) : null
  } catch {
    return null
  }
}

function saveSeen(userId: string, seen: Record<string, string>): void {
  try {
    window.localStorage.setItem(seenKey(userId), JSON.stringify(seen))
  } catch {
    // storage blocked: alerts may repeat on the next visit
  }
}

/**
 * Tells a caretaker when the owner decides one of their discount requests, wherever they are in the app.
 * Updated the moment a push arrives (PushRefresh), and when the app is opened or brought back to the foreground;
 * each decision is announced once per phone.
 */
export function DiscountDecisionAlerts() {
  const { session, membership } = useAuth()
  const { showToast } = useToast()
  const orgId = membership?.org_id
  const userId = session?.me.id
  const query = useQuery({
    queryKey: myDiscountsKey(orgId),
    enabled: Boolean(orgId && userId) && membership?.role === 'caretaker',
    // No polling: a push makes PushRefresh refetch at once; otherwise on opening / returning to the app.
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: false,
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/discount-requests', {
        params: { header: { 'x-org-id': orgId! } },
      })
      return data ?? []
    },
  })

  useEffect(() => {
    if (!userId || !Array.isArray(query.data)) return
    const mine = query.data.filter((d) => d.requested_by === userId)
    const seen = loadSeen(userId)
    if (seen) {
      for (const d of mine) {
        if (seen[d.id] !== 'pending' || d.status === 'pending') continue
        const amount = formatINR(d.requested_rent_paise)
        if (d.status === 'approved') {
          showToast(`Owner approved ${amount} for bed ${d.bed_label}. Open the check-in to finish it.`, 'success')
        } else {
          const note = d.decision_note ? `: ${d.decision_note}` : '.'
          showToast(`Owner rejected ${amount} for bed ${d.bed_label}${note}`, 'error')
        }
      }
    }
    // First run on this phone: remember the current state without announcing old decisions.
    saveSeen(userId, Object.fromEntries(mine.map((d) => [d.id, d.status])))
  }, [query.data, userId, showToast])

  return null
}
