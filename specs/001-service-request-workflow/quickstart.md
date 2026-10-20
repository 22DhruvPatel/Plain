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

For local Google OAuth, configure the Google provider in the local Supabase Auth configuration and
use its documented local callback URL (normally `http://localhost:54321/auth/v1/callback`). Put the
OAuth secret only in ignored local environment/configuration consumed by the local Auth service;
never use a `VITE_` prefix for it. The end-to-end suite uses synthetic email/password accounts so
it does not depend on an external OAuth service.

Start the app:

```powershell
npm run dev
```

Open the local URL printed by Vite. Use only synthetic accounts and businesses. The local seed or
test setup provisions a synthetic Customer, an Administrator, and development-only eligible
Technicians; it must not include a reusable production password.

## Validation Commands

Run the merge gates from the repository root:

```powershell
npm run lint
npm run typecheck
npm run test:unit
npx supabase test db
npm run test:e2e
npm run build
```

The pgTAP suite must include one file per exposed table and assert both grants and RLS behavior.
The Playwright suite covers a Customer signup/request, automatic assignment, Technician status
updates, Customer status visibility, and role-based routes. If browser binaries are not installed
on the machine, install the pinned Playwright browser once with `npx playwright install chromium`.

## Required Acceptance Scenarios

1. Business A can submit and read its own request; Business B cannot list, read by ID, insert for,
   update, or delete Business A's request. Confirm denied writes leave the original row unchanged.
2. A Technician can read and progress only currently assigned requests. Guessed IDs, browser-edited
   roles, business IDs, assignee IDs, and status fields grant no extra access.
3. An Administrator can review the full operational queue through the audited path but cannot
   choose or override a Technician. Development Technician setup is rejected outside local/test.
4. The Customer form rejects missing service, need, and urgency; allows no preferred time; shows a
   fixed CAD price; warns against sensitive content; and never opens a payment step.
5. Matching tests cover risk-tier rejection, suitable low-risk assignment to a less-experienced
   eligible Technician, workload and recency tie-breaks, no-eligible behavior, and idempotent retry.
6. Every status transition creates exactly one immutable history entry with the correct actor and
   timestamp; out-of-order transitions are rejected without changing the request.
7. Attempt to set the role to `Administrator` from browser inputs or editable Auth metadata; the
   database profile and effective permissions remain unchanged.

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