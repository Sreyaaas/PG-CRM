# UX redesign plan: frictionless for first-time users, tuned for iOS PWA

Inputs: a read of the current frontend and API (Nov 2026), [PRODUCT.md](PRODUCT.md), and Eleken's
[CRM UX design article](https://www.eleken.co/blog-posts/crm-ux-design).

## 1. Verdict

A restructure, not a rebuild. The visual foundation stays (Marigold tokens, light/dark, 44 px targets, 16 px inputs,
safe areas, accessible sheets, plain-English copy, offline queue). Friction comes from where things sit, how many
steps the daily actions take, and how data loads.

**Decided:** the home screen stays a **report** for both owner and caretaker. Reading the state of the business is
how they decide what to do next. The change is that every figure on it leads straight to the filtered list where
the action happens.

## 2. Problems found

| # | Problem | Where |
|---|---|---|
| P1 | Home figures link to whole, unfiltered pages ("Dues" opens all dues, not the overdue ones) | `OwnerDashboardPage`, `CaretakerHomePage` |
| P2 | Owner's Money is hidden under More on phones; Approvals has its own tab although Today already shows approvals | owner bottom nav |
| P3 | Caretaker's residents and beds are buried under More | caretaker bottom nav |
| P4 | "Log payment" takes 3 steps: page → pick resident → sheet | quick actions |
| P5 | Residents, global search and both homes fire one bed-board request **per building** and search on the phone | `useBoards()` |
| P6 | Long forms with every field visible (Property form ~13 fields) | `PropertyFormPage` |
| P7 | No guided first run for a new owner | owner Today |
| P8 | iOS PWA gaps: no install prompt on iOS, keyboard covers sheet buttons, print is unreliable, iOS rarely checks for updates | shell, sheets, PWA config |
| P9 | Visual: the owner summary card used gradients (against the "no decorative gradients" rule; it was failing the design-system test), two home links pointed to a route that doesn't exist (`/owner/money/dues`) | `OwnerDashboardPage` |

## 3. Principles

1. Home is a report for each role; every figure is a link to its exact, pre-filtered list.
2. Frequency decides placement: daily jobs are a bottom tab or one tap from home; setup lives in Settings.
3. Frequent actions are one tap from where the user is.
4. Show the essentials first; "More settings" reveals the rest; prefill what we know.
5. Every screen works without the back gesture (iOS standalone has none).

## 4. Target structure

**Caretaker tabs:** Home · People · [+] · Dues · More
- Home: report (beds, dues, overdue, check-ins waiting, open complaints, my cash); figures drill down.
- People: residents list (server search) with a Residents / Rooms switch (Rooms = bed board).
- [+]: Log payment opens a "Who is paying?" picker, then the payment sheet. Other actions as before.
- Dues: `?filter=overdue` shows only overdue.
- More: expenses, complaints, my cash, check-ins, settings.

**Owner tabs:** Today · Money · [+] · Properties · More
- Today: the existing report (P&L, occupancy, attention, activity) plus a **setup checklist** until the basics are
  done: building → rooms → UPI QR → first resident, with "add a caretaker" optional.
- Money: dues, reconcile, cash.
- Properties: buildings, rooms, poster, UPI.
- More: residents, bed board, approvals, staff, complaints, expenses, settings.

The theme toggle stays in the top bar: it is an acceptance criterion (FE-05/AC3).

## 5. API changes

| Endpoint | Purpose |
|---|---|
| `GET /bed-board?property_id=` | Every building's bed board in **one** request (property optional). Replaces the per-building fan-out |
| `GET /residents?q=&property_id=&status=&limit=` | Residents list with server-side search (name, phone, room/bed), status `current` / `on_notice` / `moved_out` / `all`, and what each owes |
| `GET /home` | Role-aware report figures in one request, plus the owner's setup steps computed from data |

Rules kept: queries through `OrgContext.tx()`, RLS decides visibility (caretakers see only their buildings), money
in integer paise, standard error shape, `contract/openapi.json` regenerated.

## 6. iOS PWA

| Issue | Fix |
|---|---|
| No `beforeinstallprompt` on iOS | One-time "Add to Home Screen" sheet in Safari after sign-in, with the Share steps; note that you sign in once more after adding |
| No back gesture in standalone | Already handled: every detail page has a back link; the More tab now lights up for sections without their own tab |
| Keyboard covers sheet footers | Track `visualViewport`, expose `--kb-inset`, lift sheets; hide the bottom nav while typing |
| iOS rarely checks for a new version | Check for updates when the app comes back to the foreground (auto-update itself is unchanged; deferring its reload while a form is open is still open) |
| `window.print()` unreliable in standalone | Share button (`navigator.share`) on receipt and poster |
| Denied GPS blocks no-bill expenses | iOS-specific recovery steps in the error |
| Minimal manifest | `id`, `scope`, `orientation`, app shortcuts |

Not done here (needs a device or a product decision): splash images per iPhone size, `black-translucent` status bar,
Web Push.

Test on iPhone SE and a Dynamic Island iPhone, both in a Safari tab and installed, light and dark.

## 7. Visual polish

- Tab bar: a soft brand pill behind the active icon instead of a thin line; translucent, blurred top and tab bars
  (solid where `backdrop-filter` isn't supported).
- Owner summary card: flat brand tint instead of gradients.
- Caretaker home: vacant / on-notice figures are their own tappable chips.
- People switch (Residents / Rooms) as a segmented control; setup checklist with progress bar and numbered steps.
- Property form: essentials first, the rest in collapsible "More" sections (open when editing or on an error).

## 8. Delivery order

1. API: `/bed-board`, `/residents`, `/home` with tests; regenerate the contract and frontend types.
2. Data: `useBoards()` on the single org-wide request; Residents and search on `/residents`.
3. Structure: new tab bars, People switch, home drill-down links, setup checklist, theme toggle move.
4. Actions and forms: payment picker from [+], Property form "More settings".
5. iOS: back links, keyboard inset, safe update, install sheet, share, GPS help, manifest.
6. Verify: backend tests + ruff, frontend typecheck, lint, unit tests, build.

## 9. Success measures

| Measure | Target |
|---|---|
| Log a cash payment from home | ≤ 3 taps |
| Find a resident | 1 request, server-side |
| Requests to draw a home screen | constant, not one per building |
| New owner: signup → first resident | guided by the checklist, no help needed |
| iOS standalone, keyboard open | no hidden Save / Log buttons |

## 10. Round 2: daily-use features and bug fixes

**Features**
- **Today at the desk** (both homes): residents due to arrive today or late (one-tap *Arrived*) and residents due
  to leave today or overdue (*Move out*). Hidden when there's nothing to do.
- **Close the day** (caretaker, from + and More): today's cash and UPI logged, expenses paid from their cash, and
  the cash to hand to the owner, with a WhatsApp summary. Only the owner's handover lowers cash in hand (threat #1).
- **Large text** (Settings → Appearance): page content and sheets scale up; the top and tab bars stay put.
- **Safe updates**: a new version reloads only when no sheet is open, no field is being typed in and no form is
  half-filled (or when the app goes to the background). The "Reload to update" button now works.
- **iPhone launch screens**: light and dark, 12 sizes, in `public/splash` (rebuild with `tools/generate_splash.py`).

**Bugs fixed**
- Staff were signed out every 15 minutes: the 30-day refresh token was never stored or used. Now refreshed
  silently (one at a time, also across tabs, since reusing a refresh token ends the session); offline doesn't sign
  anyone out; logout revokes the session on the server.
- Phone numbers from autofill / paste (`+91 98765 43210`) were cut at 10 characters and rejected. Now normalised on
  login, signup and add-caretaker.
- Blocked browser storage (Safari private mode) could crash sign-in or leave a blank screen at start-up.
- The demo Owner / Caretaker sign-in buttons showed on production builds; now dev builds only, or
  `VITE_DEMO_LOGIN=true`.
- A check-in could be approved onto a switched-off bed, which the bed board then hid. New rule in Postgres
  (`*_stays_active_bed.sql`).
- The old name "PG-CRM" still showed in the desktop sidebar, Settings and the add-caretaker message.
- Five frontend tests were failing: four reconciliation upload tests (jsdom files can't go through Node's fetch;
  the tests now use Node's File / FormData) and one settlement test still looking for the old button label.

**Deploying**: apply the new migration (`uv run python scripts/migrate.py`) before the new backend goes live.

**Logo**: the gradient "N + dot" icon and the separate house outline in the app are replaced by one flat mark, a
doorway arch that is also the "n" of Nivas (home). Same geometry in `public/favicon.svg`, `BrandMark` (drawn in
`currentColor`, so it follows the palette setting) and the PNGs from `tools/generate_icons.py`, which also adds an
Android maskable icon, a full-bleed iPhone home-screen icon and rebuilds the launch images.
