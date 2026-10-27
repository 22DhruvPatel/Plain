# Local Quickstart and Validation

**Feature**: [spec.md](spec.md)
**Plan**: [plan.md](plan.md)
**Data and RLS design**: [data-model.md](data-model.md)
**Route contract**: [contracts/role-workflows.md](contracts/role-workflows.md)

## Prerequisites

- Git, Node.js with npm, and Docker Desktop installed and running.
- A working network connection the first time dependencies and Supabase images are downloaded.
- For optional Google sign-in locally, a Google OAuth client and secret configured in local Supabase
  Auth settings. Email/password and automated tests do not require Google credentials.

## Start From a Clean Checkout

Run these commands in PowerShell from the repository root after the application scaffold and lock
file have been added:

```powershell
npm ci
npx supabase start
npx supabase db reset
npx supabase status -o env
Copy-Item .env.example .env.local
```

`supabase db reset` is destructive to the local Supabase database: it recreates that local database
from checked-in migrations and synthetic seed data. Do not point this command at a hosted project.

Edit `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the local API URL
and anon key shown by `supabase status -o env`. Do not copy `SERVICE_ROLE_KEY` or any secret key into
the Vite environment. The `.env.example` contains variable names with empty values only.

## Seed Local Development Accounts

After the local database is running, obtain the local `SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY` from `npx supabase status -o env`; keep both values only in the local
PowerShell session or ignored local environment file. Run the development seed explicitly:

```powershell
$env:SUPABASE_URL = "http://127.0.0.1:54321"
$env:SUPABASE_SERVICE_ROLE_KEY = "<local-only value from supabase status>"
$env:ALLOW_DEV_SEED = "true"
npm run seed:dev
```

The script at `scripts/seed-dev.mjs` must parse the target URL and require its hostname to be exactly
`localhost` or `127.0.0.1`, and require `ALLOW_DEV_SEED=true`, before making any changes. If either
check fails or the target cannot be determined, it exits non-zero without writes. It creates one
Administrator, two `Standard` and two `Experienced` synthetic Technicians, and marks these
Technicians `dev_verified` for synthetic testing only. The script is idempotent and excluded from
production builds and deployments. Never use a hosted URL or production service key with it.
`supabase db reset` only seeds canonical roles and approved catalog data; it does not create
application accounts.

In the development catalog, New Employee Setup is $90 CAD, Account and Password Recovery is $45 CAD,
and Network Check is $95 CAD, all before tax and display-only. Network Check only observes Wi-Fi,
speed, and signal and produces a report; it performs no configuration changes and never requests
credentials. Standard and Experienced Technicians may receive Network Check; only Experienced
Technicians may receive Account and Password Recovery or New Employee Setup. These prices must be
reconfirmed before launch, and no payment is collected in this slice.

Administrator self-signup does not exist. For production, the owner runs a documented one-time
server-side script or migration manually from the owner's machine, using a service key held only on
that machine. The key must not be exposed through a public endpoint or stored in the repository.
The seed script is not used for this operation. The owner verifies the first Administrator account
and removes local copies of the service key after bootstrap. There is no Administrator self-signup.

For local Google OAuth, configure the Google provider in the local Supabase Auth configuration and
use its documented local callback URL (normally `http://localhost:54321/auth/v1/callback`). Put the
OAuth secret only in ignored local environment/configuration consumed by the local Auth service;
never use a `VITE_` prefix for it. The end-to-end suite uses synthetic email/password accounts so
it does not depend on an external OAuth service.

Start the app:

```powershell
npm run dev
```

Open the local URL printed by Vite. Use only synthetic accounts and businesses. Run the guarded
local seed script to provision the synthetic Administrator and eligible Technicians; create the
synthetic Customer through the signup flow. The seed must not include a reusable production
password.

## Validation Commands

Run the merge gates from the repository root:

```powershell
npm run lint
npm run typecheck
npm run test:unit
npm run test:seed
npx supabase test db
npm run test:e2e
npm run build
```

The pgTAP suite must include one file per exposed table and assert both grants and RLS behavior.
The Playwright suite covers a Customer signup/request, automatic assignment, Technician status
updates, Customer status visibility, and role-based routes. If browser binaries are not installed
on the machine, install the pinned Playwright browser once with `npx playwright install chromium`.
`npm run test:e2e` also runs the Customer, Technician, and Administrator keyboard/focus and
responsive-view checks in `tests/e2e/accessibility-and-responsive.spec.ts`. Browser tests that
create Auth fixtures require the local Supabase URL, anon key, and service-role key in the test
process; the accessibility test rejects non-local Supabase URLs before using the service-role key.
`npx supabase test db` includes the request-list pagination/RLS test.

## SC-007 Staging Load Test

The load profile is a hosted staging operation, not a local capacity certification. Before running
it, confirm an approved Supabase project in Canada Central (`ca-central-1`) and its plan tier matches
the production-planned tier. Obtain authorization to create synthetic data and incur the project's
load/cost. The profile only seeds an empty Auth/business/request dataset; it refuses to run if any
Auth users, profiles, businesses, or requests already exist. Do not use production or a project with
real client data. Check the database URL hostname against the approved staging project reference
before connecting.

`supabase/seed/load-profile.sql` is an explicit psql script and is not included in the normal
`supabase db reset` seed list. It requires both `allow_load_profile_seed=true` and a unique
synthetic password of at least 12 characters for `load-customer@example.test`. Keep the staging
database URL and password only in the current PowerShell process; never put them in `.env.local`,
Vite variables, or source control. For example, after independently verifying the approved staging
database URL and setting the variables:

```powershell
$env:STAGING_DATABASE_URL = "<approved staging database URL>"
$env:LOAD_TEST_PASSWORD = "<unique synthetic password>"
psql $env:STAGING_DATABASE_URL `
  -v allow_load_profile_seed=true `
  -v "load_test_password=$env:LOAD_TEST_PASSWORD" `
  -f .\supabase\seed\load-profile.sql
```

The SQL transaction creates exactly 500 synthetic businesses, 5,000 Auth users/profiles, and
50,000 synthetic requests, checks those totals, analyzes the relevant tables, and prints RLS-aware
request-list query plans. The deterministic request ID for the first synthetic Customer is
`20000000-0000-4000-8000-000000000001`. Keep that Customer's password and ID in the test process
only. Never use a service-role key for k6 requests.

Run the load profile from a machine with k6 installed. Set the following variables from the
approved staging project and the synthetic Customer just seeded, then run the checked-in 20-VU,
15-minute profile:

```powershell
$env:STAGING_SUPABASE_URL = "<approved staging API URL>"
$env:STAGING_SUPABASE_ANON_KEY = "<staging anon key>"
$env:STAGING_TEST_EMAIL = "load-customer@example.test"
$env:STAGING_TEST_PASSWORD = $env:LOAD_TEST_PASSWORD
$env:STAGING_TEST_REQUEST_ID = "20000000-0000-4000-8000-000000000001"
k6 run .\tests\load\request-views.js
```

`tests/load/request-views.js` authenticates as that Customer and exercises its paginated request
list and one owned request's status/history view using only the anon key and Customer access token.
It fails if either view's p95 is 500 ms or higher, its error rate is 1% or higher, or the requests
return an invalid/unbounded result. Record the approved project reference, region, plan tier,
seed totals, test duration, p95, and error rates before marking T052 complete. A passing local test
does not satisfy SC-007; no hosted target or plan tier has been approved for this implementation.

## Required Acceptance Scenarios

1. Business A can submit and read its own request; Business B cannot list, read by ID, insert for,
   update, or delete Business A's request. Confirm denied writes leave the original row unchanged.
2. A Technician can read and progress only currently assigned requests. Guessed IDs, browser-edited
   roles, business IDs, assignee IDs, and status fields grant no extra access.
3. An Administrator can view all requests, assignment decisions, audit records, and aged unmatched
   alerts through read-only audited paths. Direct database/API attempts to insert, update, or delete
   assignment records as Administrator are denied. Development seed execution is rejected unless
   both the positively local hostname and explicit opt-in are present.
4. The Customer form rejects missing service, need, and urgency; allows no preferred time; shows a
   fixed CAD price; warns against sensitive content; and never opens a payment step. Network Check
   remains read-only and never requests credentials or offers configuration changes.
5. Assignment tests cover `dev_verified` plus service-tier eligibility, fewest-open-requests
   selection, stable Technician ID tie-breaking,
   `rule v1` and candidate-count audit contents, no eligible Technician, automatic retry when
   eligibility changes, and concurrent requests without stale counts or duplicate assignments.
6. A request with no eligible Technician enters `Awaiting assignment`; its read-only Administrator
   alert appears after the configured threshold (default 15 minutes).
7. Every status transition creates exactly one immutable history entry with the correct actor and
   timestamp; out-of-order transitions are rejected without changing the request. Repeating a
   successful transition action is idempotent and does not append another history entry.
8. Attempt to set the role to `Administrator` from browser inputs or editable Auth metadata; the
   database profile and effective permissions remain unchanged.
9. Attempt to read or write `technician_tier` and `dev_verified` as the Technician and to write them
   as Administrator; database access is denied. Attempt to submit a Network Check configuration
   change or credential field; the feature exposes neither operation.

The automatic-assignment browser workflow provisions synthetic local accounts using the local
Supabase service-role key in the Playwright test process. Obtain it from
`npx supabase status -o env` and set it as `SUPABASE_SERVICE_ROLE_KEY`; do not use a `VITE_` prefix
or expose it to the browser. The browser uses only the anon key, and the test verifies that
Administrator assignment writes are denied.

The aged-awaiting alert threshold defaults to 15 minutes. A trusted database owner may configure
it by updating `private.workflow_settings.awaiting_assignment_alert_threshold_minutes`; application
roles have no write access to this setting.

The Phase 5 browser workflow uses synthetic Customer and Technician accounts. Run it with the local
Supabase API URL and anon key plus the local service-role key in `SUPABASE_SERVICE_ROLE_KEY` for
test fixture setup. It verifies that an unrelated Technician cannot view or update the request,
the assigned Technician can progress and complete it, and the owning Customer sees the same final
status and history.

## SC-007 Staging Load Test

Use a staging Supabase project in a Canadian region, on the same plan tier planned for production.
Seed exactly 500 businesses, 5,000 users, and 50,000 service requests. Run k6 with 20 concurrent
virtual users for 15 minutes against the request-list and status views. Pass only when p95 response
time is under 500 ms and error rate is under 1%. Record environment, plan tier, seed totals, duration,
p95, and error rate. A local run is only a smoke check and cannot satisfy SC-007. Keep the RLS
filter query-plan and index checks as supporting diagnostics; they do not replace the load test.

## Environment Variable Names

The checked-in `.env.example` must contain names only, with no values:

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID=
SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET=
```

Only the Supabase URL and anon key are consumed by browser code. The Google OAuth client secret is
for the local Supabase Auth service only, is optional for local email/password tests, and must never
be exposed to Vite. Service-role/secret keys, database passwords, payment secrets, and webhook
secrets are not listed in `.env.example`, are never committed, and never enter browser code. If a
local test runner needs a local secret to provision throwaway Auth users, provide it only to that
Node test process through ignored local configuration.

## Before Any Real-Client Use

Do not use real client information or enable live work until independent third-party Technician
verification, insurance requirements, legal/privacy review, production Administrator provisioning,
approved service prices, and workload-specific capacity targets are resolved. A Canadian region is
not by itself a compliance determination.