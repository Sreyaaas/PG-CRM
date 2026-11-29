import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import type { components } from '@/api/schema'
import { useOrgId } from '@/features/properties/api'

export type HomeReport = components['schemas']['HomeReport']
export type SetupStep = components['schemas']['SetupStep']

export const homeKey = (orgId: string) => ['home', orgId] as const

/** GET /home: every figure on the home report in one request. */
export function useHomeQuery() {
  const orgId = useOrgId()
  return useQuery({
    queryKey: homeKey(orgId),
    enabled: Boolean(orgId),
    refetchOnWindowFocus: true,
    retry: false,
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/home', { params: { header: { 'x-org-id': orgId } } })
      return data ?? null
    },
  })
}

export function isHomeReport(v: unknown): v is HomeReport {
  return Boolean(v && typeof v === 'object' && 'beds' in v && 'role' in v)
}
