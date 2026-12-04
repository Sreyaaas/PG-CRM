import type { components } from '@/api/schema'
import type { CashBalance, CashLedger } from '@/features/cash/useCash'
import type { DueRow } from '@/features/dues/api'
import type { HomeReport } from '@/features/home/api'
import type { BedOption } from '../parts/BedPicker'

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
  cash_in_hand_paise: 1250000,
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

const dayISO = (offset: number) => new Date(Date.now() + offset * 86400_000).toISOString().slice(0, 10)

const PRACTICE_QR = 'Practice only. This is not a real payment.'

export const PRACTICE_DUES: DueRow[] = [
  {
    resident_id: 'p-res-1',
    full_name: 'Arun',
    phone: '9000000001',
    bed_label: '101-2',
    outstanding_paise: 870000,
    late_fee_paise: 20000,
    oldest_due_date: dayISO(-4),
    days_overdue: 4,
    unpaid_months: 2,
    whatsapp_url: 'https://wa.me/919000000001',
    // Practice: the QR holds plain text, never a real UPI address, so scanning it can't send money anywhere.
    pay_to: { upi_uri: PRACTICE_QR, upi_id: null, payee_name: 'Practice PG' },
  },
  {
    resident_id: 'p-res-2',
    full_name: 'Kiran',
    phone: '9000000002',
    bed_label: '102-1',
    outstanding_paise: 850000,
    late_fee_paise: 0,
    oldest_due_date: dayISO(0),
    days_overdue: 0,
    unpaid_months: 1,
    whatsapp_url: 'https://wa.me/919000000002',
    pay_to: { upi_uri: PRACTICE_QR, upi_id: null, payee_name: 'Practice PG' },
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

export const PRACTICE_CASH_BALANCES: CashBalance[] = [
  {
    user_id: 'p-user-1',
    full_name: 'Ravi',
    collected_paise: 1700000,
    spent_paise: 450000,
    handed_over_paise: 0,
    in_hand_paise: 1250000,
  },
]

export const PRACTICE_CASH_LEDGER: CashLedger = {
  user_id: 'p-user-1',
  full_name: 'Ravi',
  in_hand_paise: 1250000,
  entries: [
    {
      entry_at: '2026-12-03T10:15:00+05:30',
      type: 'payment',
      id: 'p-cl-1',
      property_name: 'Practice PG',
      description: 'Arun',
      notes: null,
      amount_paise: 850000,
      voided: false,
      balance_paise: 1250000,
    },
    {
      entry_at: '2026-12-02T18:40:00+05:30',
      type: 'expense',
      id: 'p-cl-2',
      property_name: 'Practice PG',
      description: 'Groceries',
      notes: null,
      amount_paise: -450000,
      voided: false,
      balance_paise: 400000,
    },
    {
      entry_at: '2026-12-02T09:05:00+05:30',
      type: 'payment',
      id: 'p-cl-3',
      property_name: 'Practice PG',
      description: 'Kiran',
      notes: null,
      amount_paise: 850000,
      voided: false,
      balance_paise: 850000,
    },
  ],
}

export const PRACTICE_COMPLAINTS = [
  { id: 'p-cmp-1', category: 'water', room_label: '101', bed_label: null, title: 'No water' },
  { id: 'p-cmp-2', category: 'wifi', room_label: '102', bed_label: null, title: 'WiFi down' },
]

export const PRACTICE_CHECKINS = [
  {
    id: 'p-checkin-1',
    full_name: 'Suresh',
    owner_must_approve: false,
  },
]

export const PRACTICE_VACANT_BEDS: BedOption[] = [
  { id: 'p-bed-1', label: '101B', status: 'vacant' },
  { id: 'p-bed-2', label: '102A', status: 'vacant' },
]

export const PRACTICE_CHECKIN_CHARGES = {
  rent_paise: 850000,
  deposit_paise: 1700000,
  maintenance_charge_paise: 50000,
}

/** This month in practice: 42,500 in, 6,000 of UPI still to check, 9,800 spent. */
export const PRACTICE_MONTH = {
  collected_paise: 4250000,
  provisional_paise: 600000,
  expenses_paise: 980000,
  net_paise: 3270000,
  upi_to_check: 1,
  expenses_to_check: 1,
}

/** One caretaker, for the staff screen in practice. */
export const PRACTICE_STAFF = [
  { user_id: 'p-ct-1', full_name: 'Ravi', phone: '9000000005', role: 'caretaker', is_active: true, assigned_property_ids: ['practice-prop-1'] },
]

/** A UPI payment no bank statement has shown yet. */
export const PRACTICE_UNVERIFIED = [
  {
    id: 'p-pay-1',
    resident_name: 'Arun',
    amount_paise: 600000,
    method: 'upi' as const,
    received_at: new Date(Date.now() - 5 * 86400_000).toISOString(),
    received_by_name: 'Ravi',
  },
]

/** A no-bill expense waiting for the owner. */
export const PRACTICE_FLAGGED_EXPENSES = [
  {
    id: 'p-exp-1',
    category: 'water_tanker' as const,
    amount_paise: 120000,
    notes: 'Tanker, morning',
    proof_path: '',
    created_by_name: 'Ravi',
  },
]

/** The owner's activity log in practice: what changed today. */
export const PRACTICE_ACTIVITY: components['schemas']['ActivityItem'][] = [
  { id: 1, at: new Date().toISOString(), actor_id: 'p-user-1', actor_name: 'Ravi', entity_type: 'payment', entity_id: 'p-pay-1', action: 'insert', property_id: 'practice-prop-1', summary: 'Recorded ₹8,500 cash from Arun' },
  { id: 2, at: new Date(Date.now() - 3_600_000).toISOString(), actor_id: 'p-user-1', actor_name: 'Ravi', entity_type: 'expense', entity_id: 'p-exp-1', action: 'insert', property_id: 'practice-prop-1', summary: 'Logged ₹1,200 water tanker (no bill)' },
]

/** The caretaker's day in practice: two cash payments, one UPI, one spend from their cash. */
export const PRACTICE_DAY: {
  payments: { method: string; amount_paise: number }[]
  expenses: { paid_from: string; amount_paise: number }[]
} = {
  payments: [
    { method: 'cash', amount_paise: 850000 },
    { method: 'cash', amount_paise: 400000 },
    { method: 'upi', amount_paise: 850000 },
  ],
  expenses: [{ paid_from: 'caretaker_cash', amount_paise: 120000 }],
}

/** The owner's spends this month in practice: one with a bill, one without. */
export const PRACTICE_SPENDS: {
  id: string
  category: string
  amount_paise: number
  expense_date: string
  bill_mode: 'has_bill' | 'no_bill'
  paid_from: 'caretaker_cash' | 'owner_direct'
}[] = [
  { id: 'p-sp-1', category: 'groceries', amount_paise: 245000, expense_date: dayISO(-1), bill_mode: 'has_bill', paid_from: 'owner_direct' },
  { id: 'p-sp-2', category: 'water_tanker', amount_paise: 120000, expense_date: dayISO(0), bill_mode: 'no_bill', paid_from: 'caretaker_cash' },
]

/** Deposit return in practice: deposit 10,000, exit deduction 1,500, no dues: give back 8,500. */
export const PRACTICE_SETTLEMENT = {
  deposit_held_paise: 1000000,
  exit_deduction_paise: 150000,
  pending_dues_paise: 0,
  suggested_net_refund_paise: 850000,
}

/** The tenant card in practice: who sits in each practice bed, and a short history of bills and payments. */
export interface PracticeTenant {
  id: string
  full_name: string
  phone: string
  room_label: string
  bed_label: string
  on_notice_until: string | null
  outstanding_paise: number
  whatsapp_url: string | null
  stay: {
    id: string
    status: 'active' | 'on_notice'
    stay_type: 'monthly'
    property_id: string
  }
  entries: { id: string; entry_date: string; type: 'invoice' | 'payment'; reference: string; amount_paise: number }[]
  late_fees: { invoice_id: string; invoice_no: string; days_late: number; fee_paise: number }[]
}

export const PRACTICE_TENANTS: Record<string, PracticeTenant> = {
  'p-res-1': {
    id: 'p-res-1',
    full_name: 'Arun',
    phone: '9000000001',
    room_label: '101',
    bed_label: '2',
    on_notice_until: null,
    outstanding_paise: 870000,
    whatsapp_url: 'https://wa.me/919000000001',
    stay: { id: 'p-stay-1', status: 'active', stay_type: 'monthly', property_id: 'practice-prop-1' },
    late_fees: [{ invoice_id: 'p-inv-3', invoice_no: 'INV-3', days_late: 4, fee_paise: 20000 }],
    entries: [
      { id: 'p-e-1', entry_date: dayISO(-64), type: 'invoice', reference: 'INV-1', amount_paise: 850000 },
      { id: 'p-e-2', entry_date: dayISO(-62), type: 'payment', reference: 'cash', amount_paise: -850000 },
      { id: 'p-e-3', entry_date: dayISO(-34), type: 'invoice', reference: 'INV-2', amount_paise: 850000 },
      { id: 'p-e-4', entry_date: dayISO(-30), type: 'payment', reference: 'upi', amount_paise: -850000 },
      { id: 'p-e-5', entry_date: dayISO(-4), type: 'invoice', reference: 'INV-3', amount_paise: 850000 },
    ],
  },
  'p-res-2': {
    id: 'p-res-2',
    full_name: 'Kiran',
    phone: '9000000002',
    room_label: '102',
    bed_label: '1',
    on_notice_until: dayISO(3),
    outstanding_paise: 850000,
    whatsapp_url: 'https://wa.me/919000000002',
    stay: { id: 'p-stay-2', status: 'on_notice', stay_type: 'monthly', property_id: 'practice-prop-1' },
    late_fees: [],
    entries: [
      { id: 'p-e-6', entry_date: dayISO(-30), type: 'invoice', reference: 'INV-4', amount_paise: 850000 },
      { id: 'p-e-7', entry_date: dayISO(-29), type: 'payment', reference: 'cash', amount_paise: -850000 },
      { id: 'p-e-8', entry_date: dayISO(0), type: 'invoice', reference: 'INV-5', amount_paise: 850000 },
    ],
  },
}
