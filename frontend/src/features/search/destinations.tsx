import {
  BedDouble,
  Building2,
  CheckCircle2,
  Contact,
  DoorOpen,
  HandCoins,
  History,
  IndianRupee,
  Landmark,
  LogOut,
  MessageSquareWarning,
  Plus,
  Receipt,
  Settings,
  Sun,
  UserCheck,
  Users,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type { HomeReport } from '@/features/home/api'

export type Base = '/owner' | '/caretaker'

/** A screen or an action, found by its name or by everyday words for it ("rent", "tenant", "leaving"). */
export interface Destination {
  label: string
  hint: string
  to: string
  icon: ReactNode
  keywords: string
}

const CARETAKER: Destination[] = [
  { label: 'Log a payment', hint: 'Cash or UPI from a resident', to: '/caretaker/payments?collect=1', icon: <Plus />, keywords: 'collect receive rent cash upi pay paid' },
  { label: 'Dues', hint: 'Who owes rent', to: '/caretaker/payments', icon: <IndianRupee />, keywords: 'rent pending balance payments money owe' },
  { label: 'Overdue rent', hint: 'Past the due date', to: '/caretaker/payments?filter=overdue', icon: <IndianRupee />, keywords: 'late unpaid defaulters dues' },
  { label: 'Vacant beds', hint: 'Free beds to fill', to: '/caretaker/beds?status=vacant', icon: <BedDouble />, keywords: 'empty free available vacancy rooms' },
  { label: 'Bed board', hint: 'Every room and bed', to: '/caretaker/beds', icon: <DoorOpen />, keywords: 'rooms beds occupancy' },
  { label: 'Residents', hint: 'Everyone staying now', to: '/caretaker/residents', icon: <Contact />, keywords: 'tenants people guests' },
  { label: 'On notice', hint: 'Residents moving out', to: '/caretaker/residents?filter=notice', icon: <LogOut />, keywords: 'leaving vacating moving out exit' },
  { label: 'Past residents', hint: 'Moved out', to: '/caretaker/residents?filter=past', icon: <Contact />, keywords: 'old former moved out vacated' },
  { label: 'Check-ins', hint: 'Residents waiting at the desk', to: '/caretaker/check-ins', icon: <UserCheck />, keywords: 'new joining onboarding approve admission' },
  { label: 'Log a complaint', hint: 'Wi-Fi, water, AC, cleaning, food', to: '/caretaker/complaints?new=1', icon: <Plus />, keywords: 'raise issue problem repair' },
  { label: 'Complaints', hint: 'Open issues', to: '/caretaker/complaints', icon: <MessageSquareWarning />, keywords: 'issues problems repairs maintenance' },
  { label: 'Log an expense', hint: 'With a bill photo', to: '/caretaker/expenses/new', icon: <Plus />, keywords: 'spend bill purchase add expense' },
  { label: 'Expenses', hint: 'Spends you logged', to: '/caretaker/expenses', icon: <Receipt />, keywords: 'spends bills purchases' },
  { label: 'My cash', hint: 'Cash in hand and handovers', to: '/caretaker/cash', icon: <HandCoins />, keywords: 'hand over handover money with me' },
  { label: 'Close the day', hint: "Today's collections and cash to hand over", to: '/caretaker/day-close', icon: <HandCoins />, keywords: 'end of day eod summary report today' },
  { label: 'Settings', hint: 'Notifications, text size, app version', to: '/caretaker/settings', icon: <Settings />, keywords: 'notifications text size font update version theme dark' },
]

const OWNER: Destination[] = [
  { label: 'Today', hint: 'Your home report', to: '/owner', icon: <Sun />, keywords: 'home dashboard report summary' },
  { label: 'Money', hint: 'Dues and collections', to: '/owner/money', icon: <IndianRupee />, keywords: 'rent dues payments collections pending balance' },
  { label: 'Overdue rent', hint: 'Past the due date', to: '/owner/money?filter=overdue', icon: <IndianRupee />, keywords: 'late unpaid defaulters dues' },
  { label: 'Match bank statement', hint: 'Reconcile UPI payments', to: '/owner/money/reconcile', icon: <Landmark />, keywords: 'reconcile bank statement upi match' },
  { label: 'Cash with caretakers', hint: 'Cash in hand and handovers', to: '/owner/money/cash', icon: <HandCoins />, keywords: 'cash handover staff money' },
  { label: 'Approvals', hint: 'Discount requests and no-bill expenses', to: '/owner/approvals', icon: <CheckCircle2 />, keywords: 'discount requests approve reject pending' },
  { label: 'Vacant beds', hint: 'Free beds to fill', to: '/owner/beds?status=vacant', icon: <BedDouble />, keywords: 'empty free available vacancy rooms' },
  { label: 'Bed board', hint: 'Every room and bed', to: '/owner/beds', icon: <DoorOpen />, keywords: 'rooms beds occupancy' },
  { label: 'Residents', hint: 'Everyone staying now', to: '/owner/residents', icon: <Contact />, keywords: 'tenants people guests' },
  { label: 'On notice', hint: 'Residents moving out', to: '/owner/residents?filter=notice', icon: <LogOut />, keywords: 'leaving vacating moving out exit' },
  { label: 'Past residents', hint: 'Moved out', to: '/owner/residents?filter=past', icon: <Contact />, keywords: 'old former moved out vacated' },
  { label: 'Check-ins', hint: 'New residents waiting', to: '/owner/check-ins', icon: <UserCheck />, keywords: 'new joining onboarding approve admission' },
  { label: 'Properties', hint: 'Your buildings', to: '/owner/properties', icon: <Building2 />, keywords: 'buildings pg hostel rooms poster qr' },
  { label: 'Add a property', hint: 'A new building', to: '/owner/properties/new', icon: <Plus />, keywords: 'new building create' },
  { label: 'Staff', hint: 'Caretakers and their buildings', to: '/owner/staff', icon: <Users />, keywords: 'caretakers add caretaker team employees' },
  { label: 'Log a complaint', hint: 'For the caretaker to fix', to: '/owner/complaints?new=1', icon: <Plus />, keywords: 'raise issue problem repair' },
  { label: 'Complaints', hint: 'Open issues', to: '/owner/complaints', icon: <MessageSquareWarning />, keywords: 'issues problems repairs maintenance' },
  { label: 'Expenses', hint: 'Spends across buildings', to: '/owner/expenses', icon: <Receipt />, keywords: 'spends bills purchases' },
  { label: 'Activity', hint: 'Who did what, and when', to: '/owner/activity', icon: <History />, keywords: 'recent log history changes audit staff did' },
  { label: 'Settings', hint: 'Notifications, text size, app version', to: '/owner/settings', icon: <Settings />, keywords: 'notifications text size font update version theme dark' },
]

export function destinationsFor(base: Base): Destination[] {
  return base === '/owner' ? OWNER : CARETAKER
}

/** One-tap lists shown before anything is typed, with today's counts when the home report is loaded. */
export interface Shortcut {
  label: string
  to: string
  count?: number
}

export function shortcutsFor(base: Base, home: HomeReport | null | undefined): Shortcut[] {
  const dues = base === '/owner' ? '/owner/money' : '/caretaker/payments'
  const list: Shortcut[] = [
    { label: 'Vacant beds', to: `${base}/beds?status=vacant`, count: home?.beds.vacant },
    { label: 'Overdue rent', to: `${dues}?filter=overdue`, count: home?.overdue_count },
    { label: 'On notice', to: `${base}/residents?filter=notice`, count: home?.beds.on_notice },
    { label: 'Open complaints', to: `${base}/complaints`, count: home?.open_complaints },
    { label: 'Check-ins', to: `${base}/check-ins`, count: home?.pending_checkins },
  ]
  if (base === '/owner') list.push({ label: 'Approvals', to: '/owner/approvals', count: home?.pending_discounts })
  return list
}
