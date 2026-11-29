import { daysUntilIST, type BoardBedWithRoom } from './useBoards'

export interface DeskItem {
  kind: 'arrival' | 'departure'
  bed: BoardBedWithRoom
  date: string
  /** Days past the date: 0 = today. */
  late: number
}

/** Who should arrive and who should leave today (or already should have): the desk's to-do for the day. */
export function deskItems(beds: BoardBedWithRoom[], now = new Date()): DeskItem[] {
  const items: DeskItem[] = []
  for (const bed of beds) {
    const s = bed.stay
    if (!s || !bed.is_active) continue
    if (s.status === 'reserved') {
      const d = daysUntilIST(s.check_in_date, now)
      if (d <= 0) items.push({ kind: 'arrival', bed, date: s.check_in_date, late: -d })
    } else if (s.status === 'on_notice' && s.expected_vacate_date) {
      const d = daysUntilIST(s.expected_vacate_date, now)
      if (d <= 0) items.push({ kind: 'departure', bed, date: s.expected_vacate_date, late: -d })
    }
  }
  // Arrivals first (someone may be standing at the desk), then by how late.
  return items.sort((a, b) => (a.kind === b.kind ? b.late - a.late : a.kind === 'arrival' ? -1 : 1))
}
