import { useMemo } from 'react'
import { useAuth } from '@/features/auth/AuthContext'
import { useBoards, type BoardBedWithRoom } from '@/features/home/useBoards'
import { usePropertiesQuery } from '@/features/properties/api'
import type { BoardBed, BoardRoom } from '@/features/rooms/api'
import { PRACTICE_BEDS, PRACTICE_PROPERTIES } from './practice/practiceData'
import { useSimpleMode } from './simpleMode'

export function useSimpleBoards() {
  const { membership } = useAuth()
  const { isPractice } = useSimpleMode()
  const orgId = membership?.org_id ?? ''

  const propertiesQuery = usePropertiesQuery()
  const liveProperties = useMemo(
    () => (Array.isArray(propertiesQuery.data) ? propertiesQuery.data : []),
    [propertiesQuery.data],
  )
  const { boards: liveBoards, isLoading: boardsLoading } = useBoards(orgId, liveProperties)

  const practiceBoards = useMemo(() => {
    const roomsMap = new Map<string, BoardRoom>()
    for (const b of PRACTICE_BEDS) {
      let room = roomsMap.get(b.room_label)
      if (!room) {
        const leadingDigit = Number.parseInt(b.room_label.charAt(0), 10)
        const floor = Number.isFinite(leadingDigit) ? leadingDigit : 0
        room = {
          id: `p-room-${b.room_label}`,
          label: b.room_label,
          floor,
          beds: [],
        } as unknown as BoardRoom
        roomsMap.set(b.room_label, room)
      }
      room.beds.push({
        id: b.id,
        label: b.label,
        status: b.status,
        is_active: true,
        base_rent_paise: b.base_rent_paise,
        stay: b.stay ?? null,
      } as unknown as BoardBed)
    }
    const rooms = Array.from(roomsMap.values())
    const beds = PRACTICE_BEDS.map((b) => ({
      id: b.id,
      label: b.label,
      status: b.status,
      is_active: true,
      base_rent_paise: b.base_rent_paise,
      stay: b.stay ?? null,
      roomLabel: b.room_label,
      propertyId: b.property_id,
      propertyName: PRACTICE_PROPERTIES[0].name,
    })) as unknown as BoardBedWithRoom[]
    return [
      {
        property: PRACTICE_PROPERTIES[0],
        rooms,
        beds,
      },
    ]
  }, [])

  if (isPractice) {
    return {
      properties: PRACTICE_PROPERTIES,
      boards: practiceBoards,
      isLoading: false,
    }
  }

  return {
    properties: liveProperties,
    boards: liveBoards,
    isLoading: propertiesQuery.isLoading || boardsLoading,
  }
}
