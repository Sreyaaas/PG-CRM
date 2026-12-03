import type { SimpleLang } from '../simpleMode'

export type Lang = SimpleLang

export type PhraseKey =
  | 'hello'
  | 'home'
  | 'back'
  | 'more'
  | 'speak'
  | 'help'
  | 'helper-call'
  | 'ok'
  | 'cancel'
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
  | 'pick-building'
  | 'pick-room'
  | 'pick-bed'
  | 'say-amount'
  | 'enter-upi-number'
  | 'saved'
  | 'cancelled'
  | 'hold-to-save'
  | 'waiting-summary'
  | 'days-left'
  | 'no-voice'
  | 'no-items'
  | 'error-happened'
  | 'practice-mode'
  | 'take-photo'

type LangMap = Record<Lang, string>

function enOnly(en: string): LangMap {
  return { kn: '', hi: '', ta: '', te: '', en }
}

export const PHRASES: Record<PhraseKey, LangMap> = {
  hello: enOnly('Hello'),
  home: enOnly('Home'),
  back: enOnly('Back'),
  more: enOnly('More'),
  speak: enOnly('Say this again'),
  help: enOnly('Help'),
  'helper-call': enOnly('Call my helper'),
  ok: enOnly('Yes, save'),
  cancel: enOnly('No, stop'),
  'bed-empty': enOnly('Empty beds'),
  'bed-occupied': enOnly('Occupied beds'),
  'bed-leaving': enOnly('People leaving'),
  'bed-booked': enOnly('Booked beds'),
  'money-due': enOnly('Rent not paid'),
  'collect-rent': enOnly('Collect rent'),
  cash: enOnly('Cash'),
  'upi-qr': enOnly('Paid on phone'),
  'person-arriving': enOnly('New person waiting'),
  complaint: enOnly('Problem in the room'),
  'c-wifi': enOnly('WiFi problem'),
  'c-water': enOnly('Water problem'),
  'c-electricity': enOnly('Electricity problem'),
  'c-plumbing': enOnly('Plumbing problem'),
  'c-ac': enOnly('AC problem'),
  'c-cleaning': enOnly('Cleaning problem'),
  'c-food': enOnly('Food problem'),
  'c-security': enOnly('Security problem'),
  'c-other': enOnly('Other problem'),
  expense: enOnly('Money spent'),
  'e-water_tanker': enOnly('Water tanker'),
  'e-electricity_bescom': enOnly('Electricity bill'),
  'e-groceries': enOnly('Groceries'),
  'e-gas_lpg': enOnly('Cooking gas'),
  'e-maintenance_repairs': enOnly('Repairs'),
  'e-cleaning': enOnly('Cleaning supplies'),
  'e-internet': enOnly('Internet bill'),
  'e-staff_salary': enOnly('Staff salary'),
  'e-security': enOnly('Security'),
  'e-other': enOnly('Other expense'),
  'bill-photo': enOnly('Take photo of the bill'),
  approve: enOnly('Yes, allow'),
  reject: enOnly('No, do not allow'),
  discount: enOnly('Price lowered'),
  caretaker: enOnly('Caretaker'),
  owner: enOnly('Owner'),
  'cash-handover': enOnly('Take cash'),
  building: enOnly('Building'),
  room: enOnly('Room'),
  calendar: enOnly('Date'),
  whatsapp: enOnly('Send on WhatsApp'),
  call: enOnly('Phone call'),
  'pick-building': enOnly('Which building?'),
  'pick-room': enOnly('Which room?'),
  'pick-bed': enOnly('Which bed?'),
  'say-amount': enOnly('{amount}'),
  'enter-upi-number': enOnly('Type the 12 numbers from their phone'),
  saved: enOnly('Done. Saved'),
  cancelled: enOnly('Stopped. Nothing saved'),
  'hold-to-save': enOnly('Press and hold the green tick'),
  'waiting-summary': enOnly('{count} things are waiting'),
  'days-left': enOnly('Leaves in {days} days'),
  'no-voice': enOnly('This phone has no voice for this language'),
  'no-items': enOnly('Nothing here right now'),
  'error-happened': enOnly('Could not save'),
  'practice-mode': enOnly('Practice mode'),
  'take-photo': enOnly('Take a photo'),
}

export function getPhraseText(key: PhraseKey, lang: Lang, vars?: Record<string, string | number>): string {
  const entry = PHRASES[key]
  const raw = entry[lang]?.trim() ? entry[lang] : entry.en
  if (!vars) return raw
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => (name in vars ? String(vars[name]) : `{${name}}`))
}
