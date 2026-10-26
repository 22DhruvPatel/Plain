**Decisions Confirmed (2026-10-23)**
# Implementation Plan: Customer Service Request Workflow

**Branch**: `001-service-request-workflow` | **Date**: 2026-10-17 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `spec.md`; assignment, scale, and role-cardinality decisions
are recorded in its Clarifications section.

## Summary

Plain's first slice lets one Customer create a business, select a fixed-price CAD service, submit a
request without paying, and track it through completion. Plain assigns each new request in a single
database transaction to the eligible Technician with the fewest open requests, using row locks to
prevent concurrent requests from selecting based on stale counts. Administrators can view requests,
assignment decisions, audit records, and overdue awaiting-assignment alerts, but cannot assign or
reassign. A guarded local-only seed script provisions one synthetic Administrator and several
synthetic eligible Technicians. All test data is synthetic. This creates the first complete service
workflow while preserving database-enforced privacy and a durable status audit trail.

This is an initial application scaffold: the repository currently contains no application source,
package manifest, Supabase project, migrations, or schema to extend.

### Technical Choices in Plain Language

- **TypeScript, React 19, Vite, and React Router** provide a typed browser application and simple
  role-specific pages. They are the constitution's stack and the requested defaults.
- **Supabase Auth and Postgres** provide sign-in and the shared request database. Row Level Security
  makes the database, rather than hidden screens, enforce who can read each record.
- **A Canada Central Supabase project** is the preferred hosted region because it is available and
  aligns with the constitution's Canadian residency preference. Region choice does not itself prove
  legal compliance.
- **Vitest** covers business rules and pure form validation without a simulated browser DOM. The
  initial smoke test uses React DOM server rendering. **pgTAP** tests each database table's RLS and
  grants. **Playwright** proves the multi-role request workflow in a browser.
- **k6** measures the specified seeded workload with 20 concurrent users and verifies the
  request-list/status-view p95 target in the target environment.
- **Plain CSS and lucide-react** follow the existing product constraints; no additional UI or state
  framework is proposed.
- **Versioned Supabase CLI migrations** keep schema, grants, and policies reproducible; no manual
  dashboard edits are part of the delivery.

### Planned Dependency Reasons

| Dependency | Reason |
|---|---|
| TypeScript, React 19, Vite, React Router, Supabase JS, lucide-react | Constitution-required application stack and authentication/data access. |
| Vitest | Fast unit and component-level tests for validation and deterministic matching rules. |
| `@types/react`, `@types/react-dom` | Provide JSX and React DOM types required for strict TypeScript checks; no runtime code is added. |
| `@types/node` | Type the local Playwright test-process fixtures and environment access; development-only, with no browser runtime code. |
| ESLint and typescript-eslint | Enforce the planned lint gate with TypeScript-aware rules and a flat ESLint config. |
| Playwright | One cross-role browser workflow is justified for sign-up, request submission, assignment, status updates, and route behavior. |
| k6 | Measures the exact SC-007 staging workload with 20 concurrent virtual users and asserts p95 and error-rate thresholds. |
| Supabase CLI | Local Supabase lifecycle, versioned migrations, database reset, and pgTAP execution. |

Use current compatible versions when implementation begins; the repository has no package manifest
or lockfile from which to pin versions today.

## Technical Context

**Language/Version**: TypeScript; React 19, per constitution.

**Primary Dependencies**: Vite, React Router, Supabase JS, lucide-react, Vitest, Playwright, k6,
and Supabase CLI; reasons are listed above.

**Storage**: Supabase Auth and PostgreSQL. Prefer the specific Canada Central region
(`ca-central-1`) for hosted data.

**Testing**: Vitest for unit and pure validation behavior; pgTAP through `supabase test db` for
every exposed table's grants and RLS; Playwright for browser-level role workflows; k6 for the
SC-007 staging workload. The initial smoke test uses server rendering and needs no DOM simulator.

**Target Platform**: Responsive desktop and mobile web browsers.

**Project Type**: Single web application using Supabase as its managed authentication and database
service; no separate custom API service is currently justified.

**Performance Goals**: Seed exactly 500 businesses, 5,000 users, and 50,000 service requests in the
staging Supabase project in a Canadian region on the same plan tier planned for production. Run
exactly 500 businesses, 5,000 users, and 50,000 requests with 20 concurrent k6 virtual users for
15 minutes against request-list and status views. Require p95 below 500 ms and error rate below 1%.
A local run is a smoke check only, not evidence for SC-007. Record the staging target and results.

**Constraints**: No payments, customer reviews/ratings, real third-party verification, AI, or
multiple Customer users per business. Skill-based, rating-based, and AI-assisted matching are out
of scope for this slice. No real client data. Technician eligibility in local tests is synthetic
and development-only. RLS and least grants precede feature queries. No role or business ownership
changes from browser-controlled fields. Secrets remain outside the repository and client bundle,
except the Supabase anon key.

**Scale/Scope**: The only capacity profile claimed is SC-007: 500 businesses, 5,000 users, 50,000
requests, 20 concurrent users, and the specified p95/error thresholds. Capacity beyond that profile
is not claimed and must be reassessed before growth. The product serves Canadian small businesses
with 5 to 100 staff, one Customer per business, and Customer, Technician, and Administrator roles.

## Decisions Confirmed (2026-10-20)

- **Assignment**: The system assigns each new request to the eligible Technician with the fewest
  open requests; ties use stable Technician ID. The append-only assignment audit stores `rule v1`,
  the open-request counts of all eligible candidates, the selected candidate, and the timestamp.
  Administrators may view requests, decisions, and audit records but cannot assign or reassign.
  Skill-based, rating-based, and AI-assisted matching are out of scope for this slice.
- **No eligible Technician**: The request enters `Awaiting assignment`. A change in eligibility
  automatically retries the rule. A read-only Administrator alert appears after a configurable
  threshold, defaulting to 15 minutes.
- **Atomic assignment**: Candidate selection, count evaluation, assignment row, request status, and
  audit record commit in one database transaction. Candidate rows are locked in stable Technician ID
  order with blocking `FOR UPDATE`, then open counts are read in a subsequent statement. This makes
  concurrent submissions wait and see the latest committed assignments; `SKIP LOCKED` could
  incorrectly treat temporarily locked candidates as ineligible without a separate retry queue.
- **Urgency**: The only values are `Low`, `Normal`, and `Urgent`. Urgency is displayed and used for
  sorting only; it creates no timer, deadline, or service-level agreement.
- **Preferred time**: Optional and not a booking. Store it as a timestamp with the business's
  configured time zone; default to the business's own setting.
- **Administrator bootstrap**: In local/development, the guarded seed script provisions the first
  synthetic Administrator and synthetic eligible Technicians. In production, the owner performs a
  documented one-time manual bootstrap. Administrator self-signup is forbidden.
- **Seed safety**: The local seed script provisions one Administrator, two Standard and two
  Experienced synthetic Technicians, is idempotent, and runs only when the database host is
  `localhost` or `127.0.0.1` AND `ALLOW_DEV_SEED=true`. If either check fails or the environment is
  unknown, it exits non-zero before changing data. It is excluded from production builds and
  deployment.
- **Local role catalog**: The initial local `roles.role_name` values are exactly `Customer`,
  `Technician`, and `Administrator`; deployment must confirm the hosted role values match before
  migration push.
- **Development catalog prices**: New Employee Setup is $90 CAD, Account and Password Recovery is
  $45 CAD, and Network Check is $95 CAD before tax. These are development display prices; no
  payment is collected, and prices must be reconfirmed before launch.
- **Technician tiers and service eligibility**: Store tier (`Standard` or `Experienced`) on the
  Technician profile. Seed two of each, all with development-only verified status. Network Check
  is read-only (observe Wi-Fi, speed, and signal; deliver a report; make no configuration changes)
  and accepts both tiers. Account and Password Recovery and New Employee Setup are Experienced-only.
  Any future network/firewall configuration service must be a separate Experienced-only offering.
- **Tier governance**: Technician tier and development-only verification are set only by the
  guarded local seed. Technicians cannot read/write their own values; Administrators have no feature
  to change them; RLS enforces this. Promotion by completed jobs or customer ratings is out of
  scope and requires a future spec. Development-only verification is not real screening.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Product value and market**: PASS. The vertical slice gives each role a useful request workflow
  for Canadian small offices; no enterprise or international expansion is included.
- **Fixed-scope services**: PASS. Services have fixed CAD prices; custom quoting and negotiation
  are absent. Monthly subscriptions and payments are not part of this slice.
- **Trust and privacy**: PASS WITH TEST-ONLY BOUNDARY. No real client data or raw credentials are
  allowed. Canadian region is preferred. Synthetic developer verification is not a real screening
  result and cannot authorize real work.
- **Software-run operations**: PASS. Plain performs assignment end to end using the fewest-open-
  requests rule, stable Technician ID tie-break, and atomic database transaction. Administrators
  have read-only assignment/audit views and cannot assign or reassign.
- **Roles and authorization**: PASS. Role names remain exactly `Customer`, `Technician`, and
  `Administrator`, matching `roles.role_name`. Every exposed table has RLS and least grants before
  the feature uses it. Browser route guards are navigation only.
- **Technology and workflow**: PASS. React 19/Vite/Supabase/React Router/lucide-react/plain CSS,
  `AuthContext`, versioned migrations, role-oriented thin slice, lint/build/typecheck, and security
  tests are retained.
- **Open gate before real onboarding**: BLOCKED BY DESIGN. Third-party Technician screening and
  insurance requirements are not implemented; all environments in this feature use synthetic
  data, and real-client onboarding remains disabled.

### Post-Design Gate (2026-10-21)

- **PASS**: Plain automatically assigns by fewest open requests with a stable-ID tie-break and an
  atomic, row-locked transaction. The Administrator has no assign/reassign capability.
- **PASS**: Role names, one-Customer-per-business scope, trusted role assignment, and RLS-before-use
  are consistent with the constitution. The role table itself must be confirmed before migration
  because this checkout contains no database schema.
- **PASS WITH TEST-ONLY BOUNDARY**: Development eligibility applies only to synthetic local/test
  Technicians and cannot authorize real work. The application must fail closed outside those
  environments.
- **PASS BY DESIGN, NOT YET EXECUTED**: Policies and per-table pgTAP tests are planned for all
  exposed tables. No application schema or tests exist in this checkout, so implementation must
  make those tests pass before a feature query is shipped.
- **BLOCKED FOR REAL-CLIENT USE**: Independent Technician screening, insurance requirements, legal
  review, and production capacity targets remain unresolved and out of this slice.

## Open Questions and Risks

### Resolve Before Implementation

- **Eligibility-change event**: Implementation must ensure the trusted event that changes
  Technician eligibility invokes the automatic assignment retry in the same transaction or a
  durable follow-up, without giving Administrators an assignment write path.
- **Hosted role compatibility**: This checkout has no database schema. Before deployment, verify
  the hosted `roles.role_name` values match the three canonical roles; do not create a duplicate
  catalog or push incompatible migrations.

### Resolve Before Production or Real-Client Data

- **Scale and availability**: SC-007 measures exactly 500 businesses, 5,000 users, and 50,000
  service requests on the staging Supabase project in a Canadian region on the production-planned
  plan tier, with 20 concurrent virtual users for 15 minutes. Request-list/status p95 must be below
  500 ms and errors below 1%. Capacity beyond this profile is not claimed and must be reassessed
  before growth; production uptime, backup, restore, and incident-response targets remain separate
  release decisions.
- **Privacy and legal review**: Have qualified counsel/privacy owners confirm PIPEDA, applicable
  provincial requirements (including PHIPA where relevant), and the professional confidentiality
  duties of clinics, law firms, and tax preparers. Confirm data retention, incident response,
  consent, processor contracts, backup/log residency, and every third-party data flow. Canada
  Central selection alone is not a compliance guarantee.
- **Technician onboarding**: Third-party identity/criminal-record screening, consent, renewal,
  payout-provider identity verification, and insurance requirements must be settled and implemented
  before real work. Development-only verification cannot satisfy this gate.
- **Sensitive request text**: A free-text need summary can still receive personal or health
  information despite warnings. Keep all testing synthetic, minimize retention, prevent text from
  entering analytics/logs, and review any live-data workflow before enabling it.
- **Privileged reads and audit retention**: Confirm which Administrator reads must be logged, who
  can inspect the audit trail, retention period, and incident review process. Audit metadata must
  not duplicate request text or secrets.

## Project Structure

### Documentation (this feature)

```text
specs/001-service-request-workflow/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── role-workflows.md
└── tasks.md              # Created by /speckit-tasks, not by this command
```

### Source Code (repository root)

```text
src/
├── pages/
│   ├── auth/
│   ├── customer/
│   ├── technician/
│   └── admin/
├── components/
│   ├── forms/
│   └── service-requests/
├── context/
│   └── AuthContext.tsx
├── lib/
│   ├── auth/
│   ├── businesses/
│   ├── service-catalog/
│   ├── service-requests/
│   ├── matching/
│   └── supabase/
├── styles/
└── main.tsx
supabase/
├── config.toml
├── migrations/
├── seed.sql
└── tests/
    └── *_rls.test.sql       # One pgTAP policy suite per exposed table
tests/
├── unit/
├── components/
└── e2e/
```

**Structure Decision**: One React/Vite application, grouped by role for routes and by domain for
business logic under the constitution-required `src/pages`, `src/components`, `src/context`, and
`src/lib` boundaries. Supabase migrations, seed data, and one pgTAP suite per exposed table live in
`supabase/`. A separate backend project is not justified for this slice; privileged database
operations use narrow database functions and do not expose service secrets to the browser.

## Complexity Tracking

No constitution violations or extra project boundaries are proposed. The single Playwright
dependency is justified above by the multi-role end-to-end workflow.
