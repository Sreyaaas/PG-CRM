import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import type { components } from '@/api/schema'
import { useOrgId } from '@/features/properties/api'
import { residentKey } from '@/features/residents/api'

type ProfileUpdate = components['schemas']['ResidentProfileUpdate']

/** A tenant's profile, on the full app's endpoint. Partial: only the fields sent change. */
export function useSaveProfile(residentId: string) {
  const orgId = useOrgId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: ProfileUpdate) => {
      const { data } = await apiClient.PATCH(
        '/api/v1/residents/{resident_id}/profile',
        {
          params: {
            path: { resident_id: residentId },
            header: { 'x-org-id': orgId },
          },
          body,
        },
      )
      if (!data) throw new Error('Empty response')
      return data
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: residentKey(orgId, residentId),
      }),
  })
}
