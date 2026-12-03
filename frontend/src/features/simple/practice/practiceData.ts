import type { HomeReport } from '@/features/home/api'

export const PRACTICE_HOME: HomeReport = {
  role: 'owner',
  beds: {
    total: 8,
    occupied: 5,
    vacant: 2,
    on_notice: 1,
    reserved: 0,
  },
  pending_checkins: 1,
  dues_count: 2,
  dues_paise: 1700000,
  overdue_count: 1,
  overdue_paise: 850000,
  open_complaints: 1,
  moving_out_soon: [],
  setup: [],
  owner: null,
  caretaker: null,
} as unknown as HomeReport

export const PRACTICE_PROPERTIES = [
  {
    id: 'practice-prop-1',
    name: 'Practice PG',
    qr_slug: 'practice-pg',
  },
]

export interface PracticeBedItem {
  id: string
  label: string
  room_label: string
  property_id: string
  status: 'vacant' | 'occupied' | 'on_notice' | 'reserved'
  base_rent_paise: number
  stay?: {
    id: string
    resident: { id: string; full_name: string }
    expected_vacate_date?: string | null
  } | null
}

export const PRACTICE_BEDS: PracticeBedItem[] = [
  { id: 'p-bed-1', label: '1', room_label: '101', property_id: 'practice-prop-1', status: 'vacant', base_rent_paise: 850000, stay: null },
  {
    id: 'p-bed-2',
    label: '2',
    room_label: '101',
    property_id: 'practice-prop-1',
    status: 'occupied',
    base_rent_paise: 850000,
    stay: { id: 'p-stay-1', resident: { id: 'p-res-1', full_name: 'Arun' } },
  },
  {
    id: 'p-bed-3',
    label: '1',
    room_label: '102',
    property_id: 'practice-prop-1',
    status: 'on_notice',
    base_rent_paise: 850000,
    stay: {
      id: 'p-stay-2',
      resident: { id: 'p-res-2', full_name: 'Kiran' },
      expected_vacate_date: new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10),
    },
  },
  { id: 'p-bed-4', label: '2', room_label: '102', property_id: 'practice-prop-1', status: 'vacant', base_rent_paise: 850000, stay: null },
]

export const PRACTICE_DUES = [
  {
    stay_id: 'p-stay-1',
    resident_id: 'p-res-1',
    resident_name: 'Arun',
    phone: '9000000001',
    bed_label: '101-2',
    room_label: '101',
    outstanding_paise: 850000,
    days_overdue: 4,
    whatsapp_url: 'https://wa.me/919000000001',
  },
  {
    stay_id: 'p-stay-2',
    resident_id: 'p-res-2',
    resident_name: 'Kiran',
    phone: '9000000002',
    bed_label: '102-1',
    room_label: '102',
    outstanding_paise: 850000,
    days_overdue: 0,
    whatsapp_url: 'https://wa.me/919000000002',
  },
]

export const PRACTICE_APPROVALS = [
  {
    id: 'p-disc-1',
    requested_by_name: 'Ravi',
    floor_rent_paise: 900000,
    requested_rent_paise: 800000,
    bed_label: '101-1',
  },
]

export const PRACTICE_CASH_BALANCES = [
  {
    user_id: 'p-user-1',
    full_name: 'Ravi',
    balance_paise: 1250000,
  },
]

export const PRACTICE_CHECKINS = [
  {
    id: 'p-checkin-1',
    full_name: 'Suresh',
    preferred_room: '101',
  },
]
