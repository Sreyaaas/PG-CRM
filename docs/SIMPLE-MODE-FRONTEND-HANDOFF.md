# Simple Mode: frontend handoff

A picture-and-voice mode for PG owners and caretakers who can't read well in any language. They already know how
to run a PG; what stops them is reading. Simple Mode replaces every word with a picture and a voice.

This file is the whole brief. It is written to be given to an AI coding agent (Gemini 4 Hydrogen) as its
instructions, together with [AGENTS.md](../AGENTS.md) and [frontend/README.md](../frontend/README.md).

---

## 0. How to work with this file (for the developer)

1. Start from the latest `main`, on a new branch: `git switch -c simple-mode main`.
2. Give the agent this file plus AGENTS.md and frontend/README.md. Tell it:
   *"Do one task from section 8 at a time. Stop after each task, run the checks in section 9, and show me the
   result. Never break the rules in section 1."*
3. Review each task before starting the next. Small steps are better: Hydrogen is fast, but it should not plan
   ten files ahead on its own.
4. Each task in section 8 has acceptance criteria (AC). AGENTS.md wants one GitHub issue per ticket: ask the
   project owner to create issues `SM-01` … `SM-12` from section 8, or work without them and the owner will
   map them later.
5. Before every commit, run the backend guard in section 9. If it prints anything, undo those changes.

---

## 1. Hard rules (the agent must never break these)

**Frontend only.** The backend, database and API contract are owned by someone else and will be improved later.

- Never create, edit or delete anything in `backend/`, `db/`, `contract/`, `tools/`, `docker-compose.yml`,
  `.github/`, `AGENTS.md`, `CLAUDE.md`.
- Never edit `frontend/src/api/schema.d.ts` or `frontend/src/api/client.ts`. Never run `npm run gen:api`.
- Only call endpoints that already exist in `contract/openapi.json`, and only through the existing hooks listed
  in section 6. Never invent an endpoint, a field, a query parameter or an enum value. If something is missing,
  **stop and write it in `docs/SIMPLE-MODE-BACKEND-NEEDS.md`**, then carry on with the rest.
- Don't change how existing pages work. Allowed edits outside `src/features/simple/` are only the ones a task
  names (router, layout routes, the two home pages, settings).
- Never delete, skip (`.skip`) or weaken an existing test. All existing tests must still pass.
- No new npm packages. Everything needed is already installed (React 19, React Router 7, TanStack Query,
  Tailwind 4, lucide-react, radix-ui, qrcode, zod). If you think one is needed, ask first.
- Money is integer paise everywhere (`8500_00` = ₹8,500). Never use floats for money. Format with the existing
  `src/components/Money.tsx` / `src/lib/money.ts`.
- The database enforces every rule (caretakers can't backdate, can't give discounts, etc.). Never try to work
  around an API error; show it.
- Simple Mode never asks the user to type letters. Only digits on a number pad.
- Every visible word in Simple Mode must have a picture and a voice next to it. A screen that needs reading is a
  bug.

---

## 2. Who it's for and what the research says

Users: PG owners (often 7th-grade schooling or less) and caretakers, on mid-range Android phones, Chrome, in
Bengaluru. Languages: Kannada, Hindi, Tamil, Telugu, English. They **can read digits** (numbers, amounts, room
numbers), but not words.

Research on people who can't read (Microsoft Research India, 90+ users in India and Africa; Google Next Billion
Users) found:

| Finding | What we do |
|---|---|
| Text screens are unusable for them; not one finished a banking task on a text app | No screen depends on reading |
| 56 of 90 couldn't use menus inside menus | Never more than 2 taps from home |
| 48 of 90 didn't know a list scrolls | No scrolling lists: one screen = one question, a big ➡️ for "more" |
| Buttons that change meaning confused them | Fixed button places, same picture = same meaning everywhere |
| Typing letters was impossible for many; digits were fine | Number pad only |
| Bank jargon failed even in their own language | Everyday words in the voice ("deposit back", not "settlement") |
| Hand-drawn pictures beat photos and abstract icons | Hand-drawn picture set (placeholder icons until it arrives) |
| A short video of a person doing the task helped most | A 10–20 s video per job, behind the "?" button |
| Pictures + voice together worked best; they feared "breaking" the phone | Voice on every picture; nothing saves until a held ✓ |
| A human helper was key | "Call for help" button |

---

## 3. Design rules (apply to every Simple Mode screen)

1. **One screen = one question.** At most 6 big targets per screen. If there are more items (rooms, people),
   show 6 and a big ➡️ "more" button. No scrolling.
2. **Flat:** home → job → done. Never deeper than 2 taps from home.
3. **Fixed places** on every screen:
   - top-left: ⬅️ back · top-right: 🔊 say this screen again · bottom-middle: 🏠 home
   - bottom-left: red ✗ (cancel/no) · bottom-right: green ✓ (yes/save)
   - A button never moves and never changes meaning.
4. **Tap targets** at least 64 × 64 px; tiles at least 140 px tall. Big digits: amounts 40 px+, room numbers 32 px+.
5. **Two tap modes** (setting, default *Learning*):
   - *Learning*: first tap = highlight + speak its name; second tap within 3 s = open/do.
   - *Confident*: tap = open; a small 🔊 on each tile speaks it.
6. **Saving needs press-and-hold** (1 s, a ring fills) on the green ✓ for anything that writes data (payment,
   expense, complaint, approval, cash). Then a **5-second cancel**: a big red ✗ with a countdown; the request is
   only sent when it reaches 0. After saving: green tick animation + success sound + short vibration
   (`navigator.vibrate`).
7. **Errors:** a red ✗ picture + the voice reads the API's `error.message` (also shown in small text for a
   helper). Never a silent failure.
8. **Colours** (always with a shape too, for colour-blind users):

   | Meaning | Colour | Shape |
   |---|---|---|
   | Empty bed | green | bed outline, empty |
   | Occupied bed | blue | bed with a person |
   | Leaving (on notice) | orange | bed with an exit arrow |
   | Booked (reserved) | purple | bed with a lock |
   | Money due | red | ₹ in a circle |

   Use CSS variables, defined once in `src/features/simple/simple.css`, with light and dark values. Note: the
   normal app's bed badges use different colours (occupied = green); don't change them (see task SM-12).
9. **Numbers:** always digits, Indian grouping (`₹8,500`, `₹1,20,000`), `tabular-nums`. Dates as a calendar
   picture with the day number big, plus "today / tomorrow / in N days" pictures.
10. **No hidden gestures:** no swipe-only actions, no long-press-only actions (except the hold on ✓), no menus.

---

## 4. Picture dictionary

Every picture goes through one component, `<Pic id="…" />`, so the illustrator's art can replace the
placeholders in one place later.

- Final art: `frontend/public/simple/pics/<id>.svg` (hand-drawn, coming from an illustrator).
- Until a file exists, `<Pic>` shows the placeholder: the lucide icon below, inside a coloured rounded shape.
- Each picture has a voice key with the same id (section 5).

| id | Meaning | Placeholder (lucide) | Used in |
|---|---|---|---|
| `bed-empty` | Empty bed | `BedSingle` | home, beds |
| `bed-occupied` | Occupied bed | `BedDouble` | beds |
| `bed-leaving` | Leaving (on notice) | `DoorOpen` | home, leaving |
| `bed-booked` | Booked | `Lock` | beds |
| `money-due` | Rent not paid | `CircleAlert` + ₹ | home, dues |
| `collect-rent` | Collect rent | `HandCoins` | home, collect |
| `cash` | Cash notes | `Banknote` | collect, cash |
| `upi-qr` | Phone / QR payment | `QrCode` | collect |
| `person-arriving` | New person waiting | `UserPlus` | home |
| `complaint` | Problem | `Wrench` | home |
| `c-wifi` `c-water` `c-electricity` `c-plumbing` `c-ac` `c-cleaning` `c-food` `c-security` `c-other` | Complaint types (match the API's `ComplaintCategory`) | `Wifi`, `Droplet`, `Zap`, `ShowerHead`, `AirVent`, `Brush`, `Utensils`, `Shield`, `CircleHelp` | complaint |
| `expense` | Money spent | `Receipt` | home |
| `e-water_tanker` `e-electricity_bescom` `e-groceries` `e-gas_lpg` `e-maintenance_repairs` `e-cleaning` `e-internet` `e-staff_salary` `e-security` `e-other` | Expense types (match the API's `ExpenseCategory`; `lease_rent` is owner-only and not in Simple Mode) | `Truck`, `Zap`, `ShoppingBasket`, `Flame`, `Hammer`, `Brush`, `Wifi`, `Users`, `Shield`, `CircleHelp` | expense |
| `bill-photo` | Photo of the bill | `Camera` | expense |
| `approve` / `reject` | Yes / No | `ThumbsUp` / `ThumbsDown` | approvals |
| `discount` | Price lowered | `TrendingDown` | approvals |
| `caretaker` / `owner` | Staff / owner | `UserCog` / `Crown` | approvals, cash |
| `cash-handover` | Caretaker gives cash to owner | `HandCoins` | cash |
| `building` | Building | `Building2` | building picker |
| `room` | Room door | `DoorClosed` | room picker |
| `calendar` | Date | `CalendarDays` | leaving |
| `whatsapp` | Send on WhatsApp | `MessageCircle` (green) | receipt, reminder |
| `call` | Phone call | `Phone` | dues |
| `help` | Help video | `CircleHelp` | every screen |
| `helper-call` | Call my helper | `PhoneCall` | home |
| `ok` / `cancel` | ✓ / ✗ | `Check` / `X` | everywhere |
| `home` / `back` / `more` / `speak` | Navigation | `House` / `ArrowLeft` / `ArrowRight` / `Volume2` | everywhere |

---

## 5. Voice

File: `src/features/simple/voice/speak.ts`. API:

```ts
type Lang = 'kn' | 'hi' | 'ta' | 'te' | 'en'
speak(key: PhraseKey, vars?: Record<string, string | number>): Promise<void>
sayAmount(paise: number): Promise<void>   // "eight thousand five hundred rupees", Indian grouping
stopSpeaking(): void
```

Order of sources:

1. **Recorded clip** `frontend/public/simple/voice/<lang>/<key>.mp3`, if it exists (native speakers record them
   later). Cache them with the existing PWA service worker so they work offline.
2. **Phone voice** (`window.speechSynthesis`) with `lang` = `kn-IN` / `hi-IN` / `ta-IN` / `te-IN` / `en-IN`, only
   if `speechSynthesis.getVoices()` has a voice for that language. The list loads late: wait for the
   `voiceschanged` event.
3. **Nothing available:** don't fail. Show a small 🔇 on the 🔊 button so a helper knows the phone has no voice for
   that language.

Phrases live in `src/features/simple/voice/phrases.ts` as `Record<PhraseKey, Record<Lang, string>>`. Fill in
`en` only. **Leave the other languages as empty strings**: a native speaker will translate them (the agent must
not machine-translate). If a language's text is empty, fall back to English.

Write every phrase in everyday words, short (under 8 words). Examples:

| key | en |
|---|---|
| `home` | Home |
| `bed-empty` | Empty beds |
| `bed-leaving` | People leaving |
| `money-due` | Rent not paid |
| `collect-rent` | Collect rent |
| `person-arriving` | New person waiting |
| `complaint` | Problem in the room |
| `expense` | Money spent |
| `cash` | Cash |
| `upi-qr` | Paid on phone |
| `approve` | Yes, allow |
| `reject` | No, don't allow |
| `pick-room` | Which room? |
| `pick-bed` | Which bed? |
| `say-amount` | {amount} |
| `enter-upi-number` | Type the 12 numbers from their phone |
| `saved` | Done. Saved |
| `cancelled` | Stopped. Nothing saved |
| `hold-to-save` | Press and hold the green tick |
| `waiting-summary` | {count} things are waiting |
| `days-left` | Leaves in {days} days |
| `no-voice` | This phone has no voice for this language |

Language choice (first time Simple Mode opens): play "hello" in each language one after another; each has a big
button showing its script's first letter (ಅ / अ / அ / అ / A). They tap the one they understood. Stored per phone.

**Not in scope:** voice *input* (speaking commands). Chrome usually sends that audio to Google, which clashes
with owners' privacy fears. A later phase.

---

## 6. Where things go

New code lives in `frontend/src/features/simple/`:

```
simple/
  simpleMode.ts          on/off, language, tap mode: localStorage + useSyncExternalStore
                         (copy the pattern of src/features/settings/appearance.ts)
                         keys: pgcrm_simple_mode ('on'|'off'), pgcrm_simple_lang, pgcrm_simple_tap ('learning'|'confident'),
                         pgcrm_simple_helper_phone (10 digits, optional), pgcrm_simple_practice ('on'|'off')
  simple.css             colours (section 3.8), big sizes
  SimpleToggle.tsx       the big on/off button for the normal home pages
  SimpleShell.tsx        layout used instead of OwnerShell/CaretakerShell when Simple Mode is on
  SimpleHome.tsx         tiles + waiting strip
  WaitingStrip.tsx
  pics/Pic.tsx           <Pic id>, placeholder fallback
  pics/pictures.ts       the dictionary in section 4
  voice/speak.ts  voice/phrases.ts
  parts/BigTile.tsx  HoldToConfirm.tsx  CancelCountdown.tsx  NumberPad.tsx  BigAmount.tsx
        RoomPicker.tsx  BedPicker.tsx  BuildingPicker.tsx  ResultScreen.tsx  HelpButton.tsx  StepDots.tsx
  flows/EmptyBeds.tsx  Leaving.tsx  MoneyDue.tsx  CollectRent.tsx  Complaint.tsx  Expense.tsx
        Approvals.tsx (owner)  TakeCash.tsx (owner)  PeopleWaiting.tsx
  practice/practiceData.ts   fake buildings/rooms/residents for practice mode
  *.test.tsx             Vitest tests next to the code
```

Routes (edit `src/routes/AppRouter.tsx`): add children `s/beds`, `s/leaving`, `s/due`, `s/collect`,
`s/complaint`, `s/expense`, `s/waiting`, and for owners `s/approvals`, `s/cash`. Their URLs are `/owner/s/...` and
`/caretaker/s/...`. The index route renders `SimpleHome` instead of the normal home when Simple Mode is on.

Layout (edit `src/routes/ProtectedRoutes.tsx`): in `OwnerLayoutRoute` / `CaretakerLayoutRoute`, if Simple Mode is
on, wrap `<Outlet />` in `SimpleShell` instead of the normal shell. Keep the auth logic exactly as it is.

### Data: use only these existing hooks

| Screen | Hook (file) | Notes |
|---|---|---|
| Waiting strip, home counts | `useHomeQuery` (`features/home/api.ts`) | `beds.vacant`, `beds.on_notice`, `dues_count`, `overdue_count`, `pending_checkins`, `open_complaints`, `moving_out_soon` |
| Owner approvals count | `usePendingApprovalsCount`, `usePendingDiscounts`, `useDecideDiscount` (`features/approvals/useDiscountRequests.ts`) | |
| Buildings | `usePropertiesQuery` (`features/properties/api.ts`) | skip the building picker when there is only one |
| Rooms and beds | `useBoards` (`features/home/useBoards.ts`) | bed `status`, `stay.expected_vacate_date`, `stay.resident_name` |
| Money due | `useDuesQuery(null)` (`features/dues/api.ts`) | `outstanding_paise`, `days_overdue`, `bed_label`, `whatsapp_url` (ready reminder link), `phone` (for 📞) |
| Collect rent | `useLogPayment` (`features/payments/api.ts`) | reuse the UPI QR and UTR logic of `features/payments/LogPaymentSheet.tsx`; cash needs no UTR; send an `Idempotency-Key` like the existing sheet does |
| Complaint | `useCreateComplaint` (`features/complaints/api.ts`) | category from the picture; optional photo the same way `ComplaintsPage.tsx` does it |
| Expense | `useCreateExpense`, `uploadExpenseProof` (`features/expenses/api.ts`) | **with a bill photo only**, see out of scope |
| Take cash (owner) | `useCashBalances`, `useRecordHandover` (`features/cash/useCash.ts`) | |
| People waiting | `usePendingCheckins` (`features/checkins/useCheckins.ts`) | show the count and room; approving opens the normal check-in screen (marked with a "helper" picture) |
| Leaving | `useBoards` (beds `on_notice`) | days left from `expected_vacate_date` with `getTodayIST()` (`features/residents/api.ts`) |

Respect roles: caretakers never see the owner-only tiles (approvals, take cash). Use the role from `useAuth()`.

---

## 7. Screens

**Home** (SimpleHome)
- Top: the waiting strip (small pictures with counts; tap one to jump straight to that job). On opening, the
  voice reads the summary once a day.
- Then up to 6 big tiles. Caretaker: Collect rent · Rent not paid · Empty beds · Leaving · Problem · Money spent.
  Owner: Rent not paid · Approvals · Take cash · Empty beds · Leaving · Problem. A 7th+ tile goes behind ➡️.
- Bottom: 📞 "Call my helper" (if a helper phone is set: `tel:` link, or a `https://wa.me/91<phone>` link, which
  opens WhatsApp where they can video call).
- Top corner: the Simple Mode switch. **Leaving Simple Mode needs a 2-second hold**, so nobody falls out by
  accident.

**Collect rent:** building (skipped if one) → rooms grid (a red dot = money due) → beds in that room drawn as beds
1, 2, 3 → big amount due (from dues) with a number pad to change the amount → 💵 cash or 📱 QR → (QR: big QR for
the resident's camera, then a number pad for the 12-digit payment number) → hold ✓ → 5 s cancel → saved → green
WhatsApp picture to send the receipt (the created payment's `whatsapp_url`).

**Rent not paid:** one person per screen: room and bed number big, amount in red, a calendar with days late.
Buttons: green WhatsApp reminder (`whatsapp_url`), 📞 call (`tel:`), ➡️ next.

**Empty beds / Leaving:** a picture of each building's rooms as coloured squares with room numbers (colours from
section 3.8). Tap a square: bed details as pictures (leaving: the date on a calendar + days left). Read-only.

**Problem:** pick a picture (9 types) → room → optional 📷 photo → hold ✓.

**Money spent:** pick a type picture → amount on the number pad → 📷 bill photo (required in Simple Mode) → hold ✓.

**Approvals (owner):** one request per screen: bed picture, old price ➡️ new price with a red down arrow, the
caretaker picture; the voice reads both amounts. Hold 👍 or 👎.

**Take cash (owner):** each caretaker's cash in hand as a big amount and a picture of note stacks. Number pad for
how much they gave → hold ✓.

**Help:** the "?" on every screen plays that job's video from `public/simple/videos/<job>.mp4` if it exists;
otherwise it reads the screen's steps aloud.

**Practice mode:** a switch in Settings → Simple Mode. Shows fake data from `practice/practiceData.ts`, a yellow
"practice" picture on every screen, and **never calls a mutation**: saving only shows the success screen.

---

## 8. Tasks (one at a time, in this order)

Test titles use the task id, e.g. `test('[SM-03/AC2] learning mode needs two taps', ...)`.

**SM-01 Simple Mode switch and storage**
- AC1 `simpleMode.ts` stores on/off, language, tap mode, helper phone, practice flag in localStorage, and works
  when storage is blocked (same as `appearance.ts`).
- AC2 A big `SimpleToggle` shows at the top of the owner Today page and the caretaker Home page; tapping it turns
  Simple Mode on.
- AC3 Turning it off needs a 2-second hold.
- AC4 The choice survives a page reload.

**SM-02 Picture component and dictionary**
- AC1 `<Pic id>` renders the SVG from `public/simple/pics/<id>.svg` when it exists, else the lucide placeholder in
  a coloured shape.
- AC2 Every id in section 4 exists in `pictures.ts` (a test checks the list).
- AC3 Each `<Pic>` has an accessible name (the English phrase) for screen readers.

**SM-03 Voice**
- AC1 `speak()` tries the recorded clip, then `speechSynthesis` with the right `lang`, then gives up quietly.
- AC2 `sayAmount(850000)` says "eight thousand five hundred rupees" in English (TTS); Indian grouping for lakhs.
- AC3 Empty translations fall back to English.
- AC4 The language picker plays each greeting and stores the choice.
- AC5 Learning mode: first tap speaks, second tap within 3 s acts. Confident mode: tap acts.

**SM-04 Simple shell and home**
- AC1 With Simple Mode on, owner and caretaker routes use `SimpleShell` (no sidebar, no bottom nav; back, speak,
  home and help in their fixed places).
- AC2 Home shows the role's tiles (section 7) with counts from `useHomeQuery`.
- AC3 The waiting strip shows only non-zero counts and jumps to the right flow.
- AC4 Caretakers never see owner tiles.
- AC5 No scrolling at 360 × 640 px (Playwright, Pixel 5 profile).

**SM-05 Parts:** BigTile, HoldToConfirm, CancelCountdown, NumberPad, BigAmount, Room/Bed/Building pickers,
ResultScreen.
- AC1 HoldToConfirm fires only after a 1 s hold; releasing early does nothing.
- AC2 CancelCountdown sends nothing if ✗ is tapped before 0; sends exactly once at 0.
- AC3 NumberPad gives digits only, caps the length, has a big ⌫.
- AC4 Pickers show at most 6 items and a ➡️ for more (no scrolling).

**SM-06 Empty beds and Leaving (read-only)**
- AC1 Rooms as coloured squares with room numbers, using the section 3.8 colours and shapes.
- AC2 Leaving shows the days left for each leaving bed.

**SM-07 Rent not paid**
- AC1 One due per screen, with the amount, days late, WhatsApp and call buttons using the API's `whatsapp_url` and
  `phone`.

**SM-08 Collect rent**
- AC1 Cash: room → bed → amount → cash → hold → countdown → `POST /payments` once, with an Idempotency-Key.
- AC2 QR: shows the QR, takes a 12-digit number on the number pad, refuses fewer digits.
- AC3 An API error (e.g. UTR already used) shows the red ✗ and reads the message aloud.

**SM-09 Problem and Money spent**
- AC1 Complaint created with the picked category and room; optional photo.
- AC2 Expense created with the picked category, amount and a bill photo; no "no bill" option in Simple Mode.

**SM-10 Owner: approvals and take cash**
- AC1 Approvals: one request per screen; hold 👍 approves, hold 👎 rejects, via `useDecideDiscount`.
- AC2 Take cash: records a handover for the chosen caretaker via `useRecordHandover`.

**SM-11 Help, helper call and practice mode**
- AC1 "?" plays the job's video if the file exists, else reads the steps aloud.
- AC2 Helper phone can be set in Settings; the home 📞 button uses it.
- AC3 Practice mode shows fake data and never sends a write request (a test asserts no POST/PATCH fetch happens).

**SM-12 (ask the owner first) Same bed colours in the normal app**
- Only if the owner agrees: change `BED_SPECS` in `src/components/StatusBadge.tsx` to the section 3.8 colours and
  update the affected tests.

---

## 9. Checks before every commit

From `frontend/`:

```bash
npm run typecheck
npm run lint
npm run test:unit
npm run build
```

Backend guard, from the repo root. It must print **nothing**:

```bash
git diff --name-only main -- backend db contract tools docker-compose.yml .github AGENTS.md CLAUDE.md frontend/src/api
```

Manual check on a real Android phone (Chrome), for each task: it works with the phone in Kannada and in Hindi;
no screen needs reading; nothing scrolls; every picture speaks.

---

## 10. Out of scope (needs backend work, the owner will add it later)

Don't build these, and don't fake them on the frontend:

- **Deposit return estimate on WhatsApp at notice time** (rent still to come, optional damage). Needs new API
  fields. Simple Mode's Leaving screen only shows the date and days left for now.
- **"No bill" expenses in Simple Mode.** The API needs a typed reason (5+ letters) for the theft check; that can't
  be done without typing. Use the normal screen.
- **Approving a check-in fully in pictures.** Opens the normal screen for now.
- Resident photos in lists, voice input, the authenticator login lock, data encryption, WhatsApp messages in
  local languages.

Write anything else you find missing in `docs/SIMPLE-MODE-BACKEND-NEEDS.md`.

## 11. Needed from the owner (not the developer)

- An illustrator for the ~40 hand-drawn pictures in section 4 (SVG, one style, drawn for this audience).
- Native speakers to translate and record the phrases in section 5 (Kannada, Hindi, Tamil, Telugu).
- About 6 short job videos (a real person using the app).
- 5–8 real owners and caretakers to test the pictures before and after building: show each picture and ask
  "what does this mean?"; redraw the ones most people get wrong.

## Sources

- Medhi et al., [Designing Mobile Interfaces for Novice and Low-Literacy Users](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf) (Microsoft Research)
- Medhi et al., [Text-free User Interfaces for Illiterate and Semi-literate Users](https://www.microsoft.com/en-us/research/?p=160568)
- Google, [How to help people navigate the internet, voice-first](https://blog.google/technology/next-billion-users/voice-users-playbook/)
- MDN, [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API)
- ISO 9186-1, [Graphical symbols: method for testing comprehensibility](https://www.iso.org/standard/59226.html?browse=tc)
