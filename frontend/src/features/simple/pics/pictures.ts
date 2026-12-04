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
  ChartColumn,
  Camera,
  Check,
  CheckCheck,
  CircleAlert,
  Activity,
  Bike,
  ClipboardCheck,
  Ban,
  BellRing,
  KeyRound,
  LockKeyhole,
  Luggage,
  MapPin,
  Printer,
  IdCard,
  ReceiptText,
  ScrollText,
  ShieldCheck,
  Sunset,
  Contact,
  CircleHelp,
  Crown,
  DoorClosed,
  DoorOpen,
  Droplet,
  Flame,
  History,
  Hammer,
  HandCoins,
  House,
  Landmark,
  Languages,
  Lock,
  LogOut,
  MessageCircle,
  Phone,
  PhoneCall,
  PiggyBank,
  Plus,
  QrCode,
  Receipt,
  ScanLine,
  Settings,
  Shield,
  ShoppingBasket,
  ShowerHead,
  ThumbsDown,
  ThumbsUp,
  Timer,
  TrendingDown,
  Truck,
  User,
  UserCog,
  UserPlus,
  Users,
  Utensils,
  Volume2,
  Wallet,
  Wifi,
  Wrench,
  X,
  Zap,
} from 'lucide-react'

export type PicId =
  | 'exit'
  | 'language'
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
  | 'approvals'
  | 'tenants'
  | 'short-stay'
  | 'add-bed'
  | 'poster'
  | 'account'
  | 'app-lock'
  | 'alerts'
  | 'change-password'
  | 'sign-out-all'
  | 'address'
  | 'bank-details'
  | 'house-rules'
  | 'close-building'
  | 'daily-rate'
  | 'rules'
  | 'details'
  | 'police-check'
  | 'food'
  | 'vehicle'
  | 'activity'
  | 'close-day'
  | 'spends'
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
  | 'my-cash'
  | 'fixed'
  | 'new-complaint'
  | 'late-fee'
  | 'this-month'
  | 'setup'
  | 'add'
  | 'staff'
  | 'scan'
  | 'upi-check'
  | 'history'
  | 'tenant'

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

// Colour carries meaning and nothing else: red for rent not paid, green for an empty bed, amber for someone
// leaving, and the yes / no / WhatsApp actions. Every other picture is ink on a white disc.
export const PICTURES: Record<PicId, PicSpec> = {
  'bed-empty': { id: 'bed-empty', label: 'Empty bed', icon: BedSingle, fg: 'var(--sm-bed-empty)', bg: 'var(--sm-bed-empty-bg)' },
  'bed-occupied': { id: 'bed-occupied', label: 'Occupied bed', icon: BedDouble, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'bed-leaving': { id: 'bed-leaving', label: 'Leaving', icon: DoorOpen, fg: 'var(--sm-bed-leaving)', bg: 'var(--sm-bed-leaving-bg)' },
  'bed-booked': { id: 'bed-booked', label: 'Booked bed', icon: Lock, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'money-due': { id: 'money-due', label: 'Rent not paid', icon: CircleAlert, fg: 'var(--sm-money-due)', bg: 'var(--sm-money-due-bg)', badge: '₹' },
  'collect-rent': { id: 'collect-rent', label: 'Collect rent', icon: HandCoins, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  cash: { id: 'cash', label: 'Cash', icon: Banknote, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'upi-qr': { id: 'upi-qr', label: 'Paid on phone', icon: QrCode, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'person-arriving': { id: 'person-arriving', label: 'New person waiting', icon: UserPlus, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  complaint: { id: 'complaint', label: 'Problem in the room', icon: Wrench, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'c-wifi': { id: 'c-wifi', label: 'WiFi problem', icon: Wifi, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'c-water': { id: 'c-water', label: 'Water problem', icon: Droplet, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'c-electricity': { id: 'c-electricity', label: 'Electricity problem', icon: Zap, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'c-plumbing': { id: 'c-plumbing', label: 'Plumbing problem', icon: ShowerHead, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'c-ac': { id: 'c-ac', label: 'AC problem', icon: AirVent, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'c-cleaning': { id: 'c-cleaning', label: 'Cleaning problem', icon: Brush, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'c-food': { id: 'c-food', label: 'Food problem', icon: Utensils, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'c-security': { id: 'c-security', label: 'Security problem', icon: Shield, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'c-other': { id: 'c-other', label: 'Other problem', icon: CircleHelp, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  expense: { id: 'expense', label: 'Money spent', icon: Receipt, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'e-water_tanker': { id: 'e-water_tanker', label: 'Water tanker', icon: Truck, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'e-electricity_bescom': { id: 'e-electricity_bescom', label: 'Electricity bill', icon: Zap, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'e-groceries': { id: 'e-groceries', label: 'Groceries', icon: ShoppingBasket, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'e-gas_lpg': { id: 'e-gas_lpg', label: 'Cooking gas', icon: Flame, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'e-maintenance_repairs': { id: 'e-maintenance_repairs', label: 'Repairs', icon: Hammer, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'e-cleaning': { id: 'e-cleaning', label: 'Cleaning supplies', icon: Brush, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'e-internet': { id: 'e-internet', label: 'Internet bill', icon: Wifi, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'e-staff_salary': { id: 'e-staff_salary', label: 'Staff salary', icon: Users, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'e-security': { id: 'e-security', label: 'Security', icon: Shield, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'e-other': { id: 'e-other', label: 'Other expense', icon: CircleHelp, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'bill-photo': { id: 'bill-photo', label: 'Photo of the bill', icon: Camera, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  approve: { id: 'approve', label: 'Yes, allow', icon: ThumbsUp, fg: 'var(--sm-ok)', bg: 'var(--sm-ok-bg)' },
  reject: { id: 'reject', label: 'No, do not allow', icon: ThumbsDown, fg: 'var(--sm-cancel)', bg: 'var(--sm-cancel-bg)' },
  // Everything waiting for the owner's yes or no: discount requests and no-bill spends.
  approvals: { id: 'approvals', label: 'Approvals', icon: ClipboardCheck, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'rules': { id: 'rules', label: "Rules", icon: ScrollText, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'details': { id: 'details', label: "Details", icon: IdCard, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'police-check': { id: 'police-check', label: "Police check", icon: ShieldCheck, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'food': { id: 'food', label: "Food", icon: Utensils, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'vehicle': { id: 'vehicle', label: "Vehicle", icon: Bike, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'activity': { id: 'activity', label: "Activity", icon: Activity, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'close-day': { id: 'close-day', label: "Today's account", icon: Sunset, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'spends': { id: 'spends', label: "Spends", icon: ReceiptText, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'short-stay': { id: 'short-stay', label: 'Short stay', icon: Luggage, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'add-bed': { id: 'add-bed', label: 'Add bed', icon: BedSingle, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'poster': { id: 'poster', label: 'Print poster', icon: Printer, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'account': { id: 'account', label: 'My account', icon: UserCog, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'app-lock': { id: 'app-lock', label: 'Authenticator lock', icon: LockKeyhole, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'alerts': { id: 'alerts', label: 'Phone alerts', icon: BellRing, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'change-password': { id: 'change-password', label: 'Change password', icon: KeyRound, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'sign-out-all': { id: 'sign-out-all', label: 'Sign out everywhere', icon: LogOut, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'address': { id: 'address', label: 'Address', icon: MapPin, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'bank-details': { id: 'bank-details', label: 'Bank details', icon: Landmark, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'house-rules': { id: 'house-rules', label: 'House rules', icon: ScrollText, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'close-building': { id: 'close-building', label: 'Close building', icon: Ban, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'daily-rate': { id: 'daily-rate', label: 'Rent per day', icon: CalendarDays, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  tenants: { id: 'tenants', label: 'Tenants', icon: Contact, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  discount: { id: 'discount', label: 'Price lowered', icon: TrendingDown, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  caretaker: { id: 'caretaker', label: 'Caretaker', icon: UserCog, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  owner: { id: 'owner', label: 'Owner', icon: Crown, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'cash-handover': { id: 'cash-handover', label: 'Take cash', icon: Wallet, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  building: { id: 'building', label: 'Building', icon: Building2, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  room: { id: 'room', label: 'Room', icon: DoorClosed, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  calendar: { id: 'calendar', label: 'Date', icon: CalendarDays, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  whatsapp: { id: 'whatsapp', label: 'Send on WhatsApp', icon: MessageCircle, fg: 'var(--sm-whatsapp)', bg: 'var(--sm-whatsapp-bg)' },
  call: { id: 'call', label: 'Phone call', icon: Phone, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  help: { id: 'help', label: 'Help video', icon: CircleHelp, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'helper-call': { id: 'helper-call', label: 'Call my helper', icon: PhoneCall, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  ok: { id: 'ok', label: 'Yes, save', icon: Check, fg: 'var(--sm-ok)', bg: 'var(--sm-ok-bg)' },
  cancel: { id: 'cancel', label: 'No, cancel', icon: X, fg: 'var(--sm-cancel)', bg: 'var(--sm-cancel-bg)' },
  exit: { id: 'exit', label: 'Leave Simple Mode', icon: LogOut, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  language: { id: 'language', label: 'Change language', icon: Languages, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  home: { id: 'home', label: 'Home', icon: House, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  back: { id: 'back', label: 'Back', icon: ArrowLeft, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  more: { id: 'more', label: 'More', icon: ArrowRight, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  speak: { id: 'speak', label: 'Speak again', icon: Volume2, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'my-cash': { id: 'my-cash', label: 'My cash in hand', icon: PiggyBank, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  fixed: { id: 'fixed', label: 'Fixed', icon: CheckCheck, fg: 'var(--sm-ok)', bg: 'var(--sm-ok-bg)' },
  'new-complaint': { id: 'new-complaint', label: 'New complaint', icon: Plus, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  setup: { id: 'setup', label: 'Setup', icon: Settings, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  add: { id: 'add', label: 'Add', icon: Plus, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  staff: { id: 'staff', label: 'Staff', icon: Users, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  scan: { id: 'scan', label: 'Scan', icon: ScanLine, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'this-month': { id: 'this-month', label: 'This month', icon: ChartColumn, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'upi-check': { id: 'upi-check', label: 'Check UPI', icon: Landmark, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  'late-fee': { id: 'late-fee', label: 'Late fee', icon: Timer, fg: 'var(--sm-money-due)', bg: 'var(--sm-money-due-bg)' },
  history: { id: 'history', label: 'Payment history', icon: History, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
  tenant: { id: 'tenant', label: 'Tenant', icon: User, fg: 'var(--sm-neutral)', bg: 'var(--sm-plate)' },
}

export const ALL_PIC_IDS = Object.keys(PICTURES) as PicId[]
