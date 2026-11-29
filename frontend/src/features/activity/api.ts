import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import type { components } from '@/api/schema'
import { useOrgId } from '@/features/properties/api'

export type ActivityItem = components['schemas']['ActivityItem']

/** GET /activity (owner only): the audit log as one line per change, newest first. No polling: it refreshes when
 * the app comes back to the foreground. */
export function useActivity({ limit, propertyId }: { limit: number; propertyId?: string | null }) {
  const orgId = useOrgId()
  return useQuery({
    queryKey: ['activity', orgId, limit, propertyId ?? 'all'],
    enabled: Boolean(orgId),
    refetchOnWindowFocus: true,
    retry: false,
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/activity', {
        params: {
          query: { limit, ...(propertyId ? { property_id: propertyId } : {}) },
          header: { 'x-org-id': orgId },
        },
      })
      return Array.isArray(data) ? data : []
    },
  })
}

export type ActivityKind = 'money' | 'expenses' | 'residents' | 'rooms' | 'complaints' | 'staff' | 'other'

/** Which kind of change a row is, from the table it was made in. */
export function activityKind(entityType: string): ActivityKind {
  const t = entityType.toLowerCase()
  if (/^(payment|invoice|cash_handover|csv_import|exit_settlement)/.test(t)) return 'money'
  if (t.startsWith('expense')) return 'expenses'
  if (/^(resident|stay|onboarding_request|discount_request)/.test(t)) return 'residents'
  if (/^(propert|bed|room)/.test(t)) return 'rooms'
  if (t.startsWith('complaint')) return 'complaints'
  if (t.startsWith('organization_member')) return 'staff'
  return 'other'
}
