import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import type { components } from '@/api/schema'
import { useOrgId } from '@/features/properties/api'

export type SettlementPreview = components['schemas']['SettlementPreview']
export type SettlementCreate = components['schemas']['SettlementCreate']
export type SettlementCreated = components['schemas']['SettlementCreated']

export function settlementPreviewKey(orgId: string, stayId: string | undefined) {
  return ['settlement-preview', orgId, stayId] as const
}

export function useSettlementPreviewQuery(stayId: string | undefined) {
  const orgId = useOrgId()
  return useQuery({
    queryKey: settlementPreviewKey(orgId, stayId),
    enabled: Boolean(orgId && stayId),
    retry: false,
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/stays/{stay_id}/settlement-preview', {
        params: { path: { stay_id: stayId! }, header: { 'x-org-id': orgId } },
      })
      if (!data) throw new Error('Settlement preview not found')
      return data
    },
  })
}

export function useSettleMutation(stayId: string | undefined) {
  const orgId = useOrgId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: SettlementCreate) => {
      const { data } = await apiClient.POST('/api/v1/stays/{stay_id}/settlement', {
        params: { path: { stay_id: stayId! }, header: { 'x-org-id': orgId } },
        body,
      })
      if (!data) throw new Error('Empty response')
      return data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: settlementPreviewKey(orgId, stayId) }),
  })
}

export interface DamageEstimate {
  paise: number
  note: string
}

/**
 * Deposit return estimate for a stay on notice: the same preview with the rent still to come, an optional
 * damage amount and a ready WhatsApp message. Nothing is saved; the real settlement happens after move-out.
 */
export function useDepositEstimateQuery(stayId: string | undefined, damage: DamageEstimate) {
  const orgId = useOrgId()
  const note = damage.note.trim()
  return useQuery({
    queryKey: [...settlementPreviewKey(orgId, stayId), 'estimate', damage.paise, note] as const,
    enabled: Boolean(orgId && stayId),
    retry: false,
    placeholderData: (previous) => previous,
    queryFn: async () => {
      const { data } = await apiClient.GET('/api/v1/stays/{stay_id}/settlement-preview', {
        params: {
          path: { stay_id: stayId! },
          header: { 'x-org-id': orgId },
          query: { damage_paise: damage.paise, damage_note: note || null },
        },
      })
      // A bad answer fails only this card, never the resident page around it.
      if (!data || !Number.isInteger(data.estimated_refund_paise)) throw new Error('Deposit estimate not found')
      return data
    },
  })
}
