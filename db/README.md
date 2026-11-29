# Database

Plain SQL migrations in [dbmate](https://github.com/amacneil/dbmate) format (`-- migrate:up` /
`-- migrate:down`). Language-neutral on purpose: the Python API today and a Rust API later use the same files.

Apply them with either:

```bash
docker compose run --rm migrate                        # dbmate in Docker
cd backend && uv run python scripts/migrate.py         # no dbmate needed
```

## What lives here (and why)

All the anti-theft rules are enforced **inside Postgres**, so no API bug can bypass them:

| File | Contents |
|---|---|
| `*_roles_and_context.sql` | `pgcrm_app` role, request context (`app.user_id`, `app.org_id`), error codes |
| `*_orgs_properties_beds.sql` | organizations, staff users, memberships, properties, rooms, beds |
| `*_residents_and_stays.sql` | role helpers, onboarding requests, residents, discount requests, stays |
| `*_ledger.sql` | invoices, payments (unique UTR), cash handovers, expenses, CSV imports, exit settlements |
| `*_guards_and_audit.sql` | audit log, no-delete triggers, floor-price lock, backdating rules, payment/expense rules |
| `*_rls_policies.sql` | Row Level Security on every table + grants (no DELETE grant anywhere) |
| `*_api_functions.sql` | `api.*` functions: login lookup, signup, add staff, public join/receipt, cash balances, P&L |
| `*_sessions_and_rate_limits.sql` | `sessions` (hashed refresh tokens, rotation, reuse revokes the family; own rows only), `rate_limit_events` (hashed keys, reachable only via `api.rate_limit_*`) |
| `*_complaints.sql` | `complaints` work queue: building-scoped RLS, forced `created_by`, resolution note + who/when on resolve, active-member assignee, no delete, audited |
| `*_organization_settings.sql` | `organizations.gstin` (format CHECK), `whatsapp_language` (en/kn/hi/ta/te, default en), `receipt_footer`; owner-only via `org_update` |
| `*_resident_profile.sql` | `food_preference`, `vehicle_number`, `emergency_contact_relation` on requests + residents; `police_verification_status` (default pending) + date, required unless pending (CHECK) |
| `*_invoice_rules.sql` | `app.invoices_guard`: caretakers can't create `kind='other'` (one-off) invoices; everything else unchanged |
| `*_cash_ledger.sql` | `api.cash_ledger(caretaker)`: one caretaker's cash payments (+), cash expenses (−) and handovers (−), same scope as `api.cash_balances()` (owner: any caretaker; caretaker: only themself), across all buildings so it sums to the balance |
| `*_payment_flag_reason.sql` | `payments.flag_reason`: the owner's reason for flagging (BE-44). `app.payments_guard` clears it on insert and lets it change only together with `status = 'flagged'` (>= 3 chars); everything else unchanged |
| `*_idempotency_keys.sql` | `idempotency_keys` (BE-32): stored responses for `Idempotency-Key` retries of POST /payments, /expenses, /cash/handovers. RLS: each user sees and inserts only their own keys in the current org (not even the owner sees others'); SELECT + INSERT only (no UPDATE / DELETE grant); `created_at` forced to `now()`. Not business data, so no audit trigger; a cleanup job may delete keys older than 7 days later |
| `*_stays_active_bed.sql` | `app.stays_active_bed_guard`: an open stay (reserved / active / on notice) can only go on an active bed (PC003), so a resident can't be checked into a switched-off bed that the bed board hides; `app.stays_guard` unchanged |
| `*_discount_onboarding_link.sql` | `discount_requests.onboarding_request_id`: the check-in request a discount was asked for (composite FK, same building; immutable like the rest of the request) so any phone can finish that check-in |
| `*_push_subscriptions.sql` | `push_subscriptions` (Web Push devices): RLS own rows only, SELECT + DELETE grants; `api.push_subscribe` registers (moves a shared device to the current user), `api.push_targets_for_discount` picks who to notify (owners on a request, the requester on a decision) so nobody reads others' endpoints, `api.push_forget` drops gone endpoints |

The tests in `backend/tests/test_db_rules.py` are the executable spec for these rules.

## Error codes raised by the DB

| SQLSTATE | Meaning | HTTP |
|---|---|---|
| `PC001` | append-only / immutable data | 409 |
| `PC002` | caretaker tried an owner-only action | 403 |
| `PC003` | business validation failed | 422 |
| `23505` | duplicate (e.g. UTR already used) | 409 |
| `42501` | RLS / privilege denied | 403 |

## Rules for new migrations

1. Every new table: `org_id` (+ `property_id` if it belongs to a building, with the composite FK to
   `properties (id, org_id)`), `ENABLE ROW LEVEL SECURITY`, explicit policies, explicit `GRANT`s to `pgcrm_app`
   (never `DELETE`), indexes on `org_id` / `property_id` / FK columns.
2. Financial or occupancy data: add it to the no-delete and audit trigger lists.
3. Money is `bigint` paise, columns end in `_paise`.
4. New `SECURITY DEFINER` functions go in schema `api` (or `app` for internals), set `search_path`, and
   `REVOKE ... FROM PUBLIC` then `GRANT EXECUTE ... TO pgcrm_app`.
5. Never edit a migration that has run on a shared database: add a new one.
