import type { LucideIcon } from 'lucide-react'
import {
  AirVent,
  ArrowLeft,
  ArrowRight,
  Banknote,
  BedDouble,
  BedSingle,
  Brush,
  Building2,
  CalendarDays,
  Camera,
  Check,
  CircleAlert,
  CircleHelp,
  Crown,
  DoorClosed,
  DoorOpen,
  Droplet,
  Flame,
  Hammer,
  HandCoins,
  House,
  Lock,
  MessageCircle,
  Phone,
  PhoneCall,
  QrCode,
  Receipt,
  Shield,
  ShoppingBasket,
  ShowerHead,
  ThumbsDown,
  ThumbsUp,
  TrendingDown,
  Truck,
  UserCog,
  UserPlus,
  Users,
  Utensils,
  Volume2,
  Wifi,
  Wrench,
  X,
  Zap,
} from 'lucide-react'

export type PicId =
  | 'bed-empty'
  | 'bed-occupied'
  | 'bed-leaving'
  | 'bed-booked'
  | 'money-due'
  | 'collect-rent'
  | 'cash'
  | 'upi-qr'
  | 'person-arriving'
  | 'complaint'
  | 'c-wifi'
  | 'c-water'
  | 'c-electricity'
  | 'c-plumbing'
  | 'c-ac'
  | 'c-cleaning'
  | 'c-food'
  | 'c-security'
  | 'c-other'
  | 'expense'
  | 'e-water_tanker'
  | 'e-electricity_bescom'
  | 'e-groceries'
  | 'e-gas_lpg'
  | 'e-maintenance_repairs'
  | 'e-cleaning'
  | 'e-internet'
  | 'e-staff_salary'
  | 'e-security'
  | 'e-other'
  | 'bill-photo'
  | 'approve'
  | 'reject'
  | 'discount'
  | 'caretaker'
  | 'owner'
  | 'cash-handover'
  | 'building'
  | 'room'
  | 'calendar'
  | 'whatsapp'
  | 'call'
  | 'help'
  | 'helper-call'
  | 'ok'
  | 'cancel'
  | 'home'
  | 'back'
  | 'more'
  | 'speak'

export interface PicSpec {
  id: PicId
  label: string
  icon: LucideIcon
  /** CSS color variable for foreground */
  fg: string
  /** CSS color variable for rounded background */
  bg: string
  /** Optional small badge text (e.g. '₹' on money-due) */
  badge?: string
}

export const PICTURES: Record<PicId, PicSpec> = {
  'bed-empty': { id: 'bed-empty', label: 'Empty bed', icon: BedSingle, fg: 'var(--sm-bed-empty)', bg: 'var(--sm-bed-empty-bg)' },
  'bed-occupied': { id: 'bed-occupied', label: 'Occupied bed', icon: BedDouble, fg: 'var(--sm-bed-occupied)', bg: 'var(--sm-bed-occupied-bg)' },
  'bed-leaving': { id: 'bed-leaving', label: 'Leaving', icon: DoorOpen, fg: 'var(--sm-bed-leaving)', bg: 'var(--sm-bed-leaving-bg)' },
  'bed-booked': { id: 'bed-booked', label: 'Booked bed', icon: Lock, fg: 'var(--sm-bed-booked)', bg: 'var(--sm-bed-booked-bg)' },
  'money-due': { id: 'money-due', label: 'Rent not paid', icon: CircleAlert, fg: 'var(--sm-money-due)', bg: 'var(--sm-money-due-bg)', badge: '₹' },
  'collect-rent': { id: 'collect-rent', label: 'Collect rent', icon: HandCoins, fg: 'var(--sm-ok)', bg: 'var(--sm-ok-bg)' },
  cash: { id: 'cash', label: 'Cash', icon: Banknote, fg: 'var(--sm-ok)', bg: 'var(--sm-ok-bg)' },
  'upi-qr': { id: 'upi-qr', label: 'Paid on phone', icon: QrCode, fg: 'var(--sm-bed-occupied)', bg: 'var(--sm-bed-occupied-bg)' },
  'person-arriving': { id: 'person-arriving', label: 'New person waiting', icon: UserPlus, fg: 'var(--sm-bed-booked)', bg: 'var(--sm-bed-booked-bg)' },
  complaint: { id: 'complaint', label: 'Problem in the room', icon: Wrench, fg: 'var(--sm-bed-leaving)', bg: 'var(--sm-bed-leaving-bg)' },
  'c-wifi': { id: 'c-wifi', label: 'WiFi problem', icon: Wifi, fg: 'var(--sm-bed-occupied)', bg: 'var(--sm-bed-occupied-bg)' },
  'c-water': { id: 'c-water', label: 'Water problem', icon: Droplet, fg: 'var(--sm-bed-occupied)', bg: 'var(--sm-bed-occupied-bg)' },
  'c-electricity': { id: 'c-electricity', label: 'Electricity problem', icon: Zap, fg: 'var(--sm-bed-leaving)', bg: 'var(--sm-bed-leaving-bg)' },
  'c-plumbing': { id: 'c-plumbing', label: 'Plumbing problem', icon: ShowerHead, fg: 'var(--sm-bed-occupied)', bg: 'var(--sm-bed-occupied-bg)' },
  'c-ac': { id: 'c-ac', label: 'AC problem', icon: AirVent, fg: 'var(--sm-bed-occupied)', bg: 'var(--sm-bed-occupied-bg)' },
  'c-cleaning': { id: 'c-cleaning', label: 'Cleaning problem', icon: Brush, fg: 'var(--sm-bed-empty)', bg: 'var(--sm-bed-empty-bg)' },
  'c-food': { id: 'c-food', label: 'Food problem', icon: Utensils, fg: 'var(--sm-bed-leaving)', bg: 'var(--sm-bed-leaving-bg)' },
  'c-security': { id: 'c-security', label: 'Security problem', icon: Shield, fg: 'var(--sm-money-due)', bg: 'var(--sm-money-due-bg)' },
  'c-other': { id: 'c-other', label: 'Other problem', icon: CircleHelp, fg: 'var(--sm-neutral)', bg: 'var(--sm-neutral-bg)' },
  expense: { id: 'expense', label: 'Money spent', icon: Receipt, fg: 'var(--sm-bed-leaving)', bg: 'var(--sm-bed-leaving-bg)' },
  'e-water_tanker': { id: 'e-water_tanker', label: 'Water tanker', icon: Truck, fg: 'var(--sm-bed-occupied)', bg: 'var(--sm-bed-occupied-bg)' },
  'e-electricity_bescom': { id: 'e-electricity_bescom', label: 'Electricity bill', icon: Zap, fg: 'var(--sm-bed-leaving)', bg: 'var(--sm-bed-leaving-bg)' },
  'e-groceries': { id: 'e-groceries', label: 'Groceries', icon: ShoppingBasket, fg: 'var(--sm-bed-empty)', bg: 'var(--sm-bed-empty-bg)' },
  'e-gas_lpg': { id: 'e-gas_lpg', label: 'Cooking gas', icon: Flame, fg: 'var(--sm-bed-leaving)', bg: 'var(--sm-bed-leaving-bg)' },
  'e-maintenance_repairs': { id: 'e-maintenance_repairs', label: 'Repairs', icon: Hammer, fg: 'var(--sm-neutral)', bg: 'var(--sm-neutral-bg)' },
  'e-cleaning': { id: 'e-cleaning', label: 'Cleaning supplies', icon: Brush, fg: 'var(--sm-bed-empty)', bg: 'var(--sm-bed-empty-bg)' },
  'e-internet': { id: 'e-internet', label: 'Internet bill', icon: Wifi, fg: 'var(--sm-bed-occupied)', bg: 'var(--sm-bed-occupied-bg)' },
  'e-staff_salary': { id: 'e-staff_salary', label: 'Staff salary', icon: Users, fg: 'var(--sm-bed-booked)', bg: 'var(--sm-bed-booked-bg)' },
  'e-security': { id: 'e-security', label: 'Security', icon: Shield, fg: 'var(--sm-money-due)', bg: 'var(--sm-money-due-bg)' },
  'e-other': { id: 'e-other', label: 'Other expense', icon: CircleHelp, fg: 'var(--sm-neutral)', bg: 'var(--sm-neutral-bg)' },
  'bill-photo': { id: 'bill-photo', label: 'Photo of the bill', icon: Camera, fg: 'var(--sm-bed-occupied)', bg: 'var(--sm-bed-occupied-bg)' },
  approve: { id: 'approve', label: 'Yes, allow', icon: ThumbsUp, fg: 'var(--sm-ok)', bg: 'var(--sm-ok-bg)' },
  reject: { id: 'reject', label: 'No, do not allow', icon: ThumbsDown, fg: 'var(--sm-cancel)', bg: 'var(--sm-cancel-bg)' },
  discount: { id: 'discount', label: 'Price lowered', icon: TrendingDown, fg: 'var(--sm-money-due)', bg: 'var(--sm-money-due-bg)' },
  caretaker: { id: 'caretaker', label: 'Caretaker', icon: UserCog, fg: 'var(--sm-bed-occupied)', bg: 'var(--sm-bed-occupied-bg)' },
  owner: { id: 'owner', label: 'Owner', icon: Crown, fg: 'var(--sm-practice)', bg: 'var(--sm-practice-bg)' },
  'cash-handover': { id: 'cash-handover', label: 'Take cash', icon: HandCoins, fg: 'var(--sm-ok)', bg: 'var(--sm-ok-bg)' },
  building: { id: 'building', label: 'Building', icon: Building2, fg: 'var(--sm-bed-occupied)', bg: 'var(--sm-bed-occupied-bg)' },
  room: { id: 'room', label: 'Room', icon: DoorClosed, fg: 'var(--sm-neutral)', bg: 'var(--sm-neutral-bg)' },
  calendar: { id: 'calendar', label: 'Date', icon: CalendarDays, fg: 'var(--sm-bed-leaving)', bg: 'var(--sm-bed-leaving-bg)' },
  whatsapp: { id: 'whatsapp', label: 'Send on WhatsApp', icon: MessageCircle, fg: 'var(--sm-whatsapp)', bg: 'var(--sm-whatsapp-bg)' },
  call: { id: 'call', label: 'Phone call', icon: Phone, fg: 'var(--sm-bed-occupied)', bg: 'var(--sm-bed-occupied-bg)' },
  help: { id: 'help', label: 'Help video', icon: CircleHelp, fg: 'var(--sm-bed-booked)', bg: 'var(--sm-bed-booked-bg)' },
  'helper-call': { id: 'helper-call', label: 'Call my helper', icon: PhoneCall, fg: 'var(--sm-bed-occupied)', bg: 'var(--sm-bed-occupied-bg)' },
  ok: { id: 'ok', label: 'Yes, save', icon: Check, fg: 'var(--sm-ok)', bg: 'var(--sm-ok-bg)' },
  cancel: { id: 'cancel', label: 'No, cancel', icon: X, fg: 'var(--sm-cancel)', bg: 'var(--sm-cancel-bg)' },
  home: { id: 'home', label: 'Home', icon: House, fg: 'var(--sm-neutral)', bg: 'var(--sm-neutral-bg)' },
  back: { id: 'back', label: 'Back', icon: ArrowLeft, fg: 'var(--sm-neutral)', bg: 'var(--sm-neutral-bg)' },
  more: { id: 'more', label: 'More', icon: ArrowRight, fg: 'var(--sm-neutral)', bg: 'var(--sm-neutral-bg)' },
  speak: { id: 'speak', label: 'Speak again', icon: Volume2, fg: 'var(--sm-bed-occupied)', bg: 'var(--sm-bed-occupied-bg)' },
}

export const ALL_PIC_IDS = Object.keys(PICTURES) as PicId[]
