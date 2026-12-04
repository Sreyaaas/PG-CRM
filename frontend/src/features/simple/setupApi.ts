import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import type { components } from '@/api/schema'
import { useOrgId } from '@/features/properties/api'

type PropertyUpdate = components['schemas']['PropertyUpdate']

/**
 * The owner's setup jobs in Simple Mode, on the same endpoints the full app's forms use. A new building gets the
 * server's defaults (rent day, notice rule, deposit...) and only a name; those are changed on the full page.
 */
export function useCreateBuilding() {
  const orgId = useOrgId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (name: string) => {
      const { data } = await apiClient.POST('/api/v1/properties', {
        params: { header: { 'x-org-id': orgId } },
        body: { name: name.trim() },
      })
      if (!data) throw new Error('Empty response')
      return data
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['properties'] }),
  })
}

export function useUpdateBuilding(propertyId: string) {
  const orgId = useOrgId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: PropertyUpdate) => {
      const { data } = await apiClient.PATCH(
        '/api/v1/properties/{property_id}',
        {
          params: {
            path: { property_id: propertyId },
            header: { 'x-org-id': orgId },
          },
          body,
        },
      )
      if (!data) throw new Error('Empty response')
      return data
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['properties'] }),
  })
}

function useRefreshRooms() {
  const orgId = useOrgId()
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['bed-board', orgId] })
    void queryClient.invalidateQueries({ queryKey: ['home', orgId] })
    void queryClient.invalidateQueries({ queryKey: ['rooms'] })
  }
}

/** One room with `sharing` beds, each at the same rent. */
export function useCreateRoom(propertyId: string) {
  const orgId = useOrgId()
  const refresh = useRefreshRooms()
  return useMutation({
    mutationFn: async (v: {
      label: string
      sharing: number
      rentPaise: number
    }) => {
      const { data } = await apiClient.POST(
        '/api/v1/properties/{property_id}/rooms',
        {
          params: {
            path: { property_id: propertyId },
            header: { 'x-org-id': orgId },
          },
          body: {
            label: v.label,
            sharing: v.sharing,
            is_ac: false,
            base_rent_paise: v.rentPaise,
          },
        },
      )
      if (!data) throw new Error('Empty response')
      return data
    },
    onSuccess: refresh,
  })
}

/** Every bed in one room at a new rent (tenants already living there keep their agreed rent). */
export function useSetRoomRent(propertyId: string) {
  const orgId = useOrgId()
  const refresh = useRefreshRooms()
  return useMutation({
    mutationFn: async (v: { roomId: string; rentPaise: number }) => {
      const { data } = await apiClient.POST(
        '/api/v1/properties/{property_id}/rooms/bulk-update',
        {
          params: {
            path: { property_id: propertyId },
            header: { 'x-org-id': orgId },
          },
          body: { room_ids: [v.roomId], bed_rent_paise: v.rentPaise },
        },
      )
      if (!data) throw new Error('Empty response')
      return data
    },
    onSuccess: refresh,
  })
}

/** Reads the shop's UPI QR text on the server and saves its UPI ID and name on the building. */
export function useUpiFromQr(propertyId: string) {
  const orgId = useOrgId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (qrText: string) => {
      const { data } = await apiClient.POST(
        '/api/v1/properties/{property_id}/upi-from-qr',
        {
          params: {
            path: { property_id: propertyId },
            header: { 'x-org-id': orgId },
          },
          body: { qr_text: qrText },
        },
      )
      if (!data) throw new Error('Empty response')
      return data
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['properties'] }),
  })
}

type RoomUpdate = components['schemas']['RoomUpdate']
type BedUpdate = components['schemas']['BedUpdate']

/** A room's number, floor or AC. */
export function useUpdateRoom() {
  const orgId = useOrgId()
  const refresh = useRefreshRooms()
  return useMutation({
    mutationFn: async (v: { roomId: string; body: RoomUpdate }) => {
      const { data } = await apiClient.PATCH('/api/v1/rooms/{room_id}', {
        params: { path: { room_id: v.roomId }, header: { 'x-org-id': orgId } },
        body: v.body,
      })
      if (!data) throw new Error('Empty response')
      return data
    },
    onSuccess: refresh,
  })
}

/** One more bed in a room that already exists. */
export function useAddBed() {
  const orgId = useOrgId()
  const refresh = useRefreshRooms()
  return useMutation({
    mutationFn: async (v: { roomId: string; label: string; rentPaise: number }) => {
      const { data } = await apiClient.POST('/api/v1/rooms/{room_id}/beds', {
        params: { path: { room_id: v.roomId }, header: { 'x-org-id': orgId } },
        body: { label: v.label, base_rent_paise: v.rentPaise },
      })
      if (!data) throw new Error('Empty response')
      return data
    },
    onSuccess: refresh,
  })
}

/** One bed's name, rent, or whether it is in use. */
export function useUpdateBed() {
  const orgId = useOrgId()
  const refresh = useRefreshRooms()
  return useMutation({
    mutationFn: async (v: { bedId: string; body: BedUpdate }) => {
      const { data } = await apiClient.PATCH('/api/v1/beds/{bed_id}', {
        params: { path: { bed_id: v.bedId }, header: { 'x-org-id': orgId } },
        body: v.body,
      })
      if (!data) throw new Error('Empty response')
      return data
    },
    onSuccess: refresh,
  })
}
