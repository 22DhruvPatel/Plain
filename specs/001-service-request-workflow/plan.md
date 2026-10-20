# Implementation Plan: Customer Service Request Workflow

**Branch**: `001-service-request-workflow` | **Date**: 2026-10-17 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `spec.md`; assignment, scale, role cardinality, and
experience-priority decisions are recorded in its Clarifications section.

## Summary

Plain's first slice lets one Customer create a business, select a fixed-price CAD service, submit a
request without paying, and track it through completion. Plain assigns eligible requests in
software, using service risk and Technician experience so newer Technicians can build experience on
suitable low-risk work. Technicians see only assigned work; Administrators can review all requests
and perform only development-only Technician setup. All test data is synthetic. This creates the
first complete service workflow while preserving database-enforced privacy and a durable status
audit trail.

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
- **Vitest** covers business rules, form validation, and UI behavior. **pgTAP** tests each database
  table's RLS and grants. **Playwright** is the one proposed end-to-end tool because this slice has
  multiple authenticated roles and must prove a complete request journey in a browser.
- **Plain CSS and lucide-react** follow the existing product constraints; no additional UI or state
  framework is proposed.
- **Versioned Supabase CLI migrations** keep schema, grants, and policies reproducible; no manual
  dashboard edits are part of the delivery.

### Planned Dependency Reasons

| Dependency | Reason |
|---|---|
| TypeScript, React 19, Vite, React Router, Supabase JS, lucide-react | Constitution-required application stack and authentication/data access. |
| Vitest | Fast unit and component-level tests for validation and deterministic matching rules. |
| Testing Library and user-event | Exercise rendered controls and realistic keyboard/form interactions without browser-level test overhead. |
| Playwright | One cross-role browser workflow is justified for sign-up, request submission, assignment, status updates, and route behavior. |
| Supabase CLI | Local Supabase lifecycle, versioned migrations, database reset, and pgTAP execution. |

Use current compatible versions when implementation begins; the repository has no package manifest
or lockfile from which to pin versions today.

## Technical Context

**Language/Version**: TypeScript; React 19, per constitution.

**Primary Dependencies**: Vite, React Router, Supabase JS, lucide-react, Vitest, Testing Library,
Playwright, and Supabase CLI; reasons are listed above.

**Storage**: Supabase Auth and PostgreSQL. Prefer the specific Canada Central region
(`ca-central-1`) for hosted data.

**Testing**: Vitest and Testing Library for unit/component behavior; pgTAP through `supabase test
db` for every exposed table's grants and RLS; Playwright for one browser-level role workflow.

**Target Platform**: Responsive desktop and mobile web browsers.

**Project Type**: Single web application using Supabase as its managed authentication and database
service; no separate custom API service is currently justified.

**Performance Goals**: One million registered accounts is the defined total-account target.
Peak concurrent sessions, request throughput, and response-time objectives are not specified and
must be established before making a production capacity claim. The first slice must use indexed,
paginated request lists and validate access behavior against large synthetic datasets.

**Constraints**: No payments, customer reviews/ratings, real third-party verification, AI, or
multiple Customer users per business. No real client data. Technician eligibility in local tests is
synthetic and development-only. RLS and least grants precede feature queries. No role or business
ownership changes from browser-controlled fields. Secrets remain outside the repository and client
bundle, except the Supabase anon key.

**Scale/Scope**: One million registered accounts total, not one million concurrent users; Canadian
small businesses with 5 to 100 staff; one Customer per business; Customer, Technician, and
Administrator roles; a short fixed-price service catalog; one request workflow.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Product value and market**: PASS. The vertical slice gives each role a useful request workflow
  for Canadian small offices; no enterprise or international expansion is included.
- **Fixed-scope services**: PASS. Services have fixed CAD prices; custom quoting and negotiation
  are absent. Monthly subscriptions and payments are not part of this slice.
- **Trust and privacy**: PASS WITH TEST-ONLY BOUNDARY. No real client data or raw credentials are
  allowed. Canadian region is preferred. Synthetic developer verification is not a real screening
  result and cannot authorize real work.
- **Software-run operations**: PASS AFTER SPEC REVISION. Plain assigns work automatically; an
  Administrator cannot choose or override a Technician. Customer reviews are a future ranking
  signal, not part of this slice.
- **Roles and authorization**: PASS. Role names remain exactly `Customer`, `Technician`, and
  `Administrator`, matching `roles.role_name`. Every exposed table has RLS and least grants before
  the feature uses it. Browser route guards are navigation only.
- **Technology and workflow**: PASS. React 19/Vite/Supabase/React Router/lucide-react/plain CSS,
  `AuthContext`, versioned migrations, role-oriented thin slice, lint/build/typecheck, and security
  tests are retained.
- **Open gate before real onboarding**: BLOCKED BY DESIGN. Third-party Technician screening and
  insurance requirements are not implemented; all environments in this feature use synthetic
  data, and real-client onboarding remains disabled.

### Post-Design Gate (2026-10-17)

- **PASS**: The spec's manual assignment conflict was resolved in favor of software-controlled
  matching, as required by the constitution. The Administrator cannot override a match.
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

- **Catalog pricing**: What fixed CAD prices should Account and Password Recovery and Network Check
  use? Do not publish these services until the owner approves each price.
- **Service/experience tiers**: Approve the risk and experience tier names, the required tier for
  each service, and who may set synthetic Technician experience. A new Technician must begin at the
  lowest tier; do not let a browser set eligibility.
- **Urgency and preferred time**: Choose the urgency options, required/optional fields, acceptable
  scheduling horizon, and behavior for local time and timezone. A preferred time remains a request,
  never a confirmed appointment.
- **No eligible match**: Specify when a `Submitted` request is retried after it has no eligible
  Technician (for example, when a Technician becomes eligible or at a scheduled retry) and what
  operational notice is shown. The Administrator cannot force an assignment.
- **Existing role schema**: There is no schema in this checkout. Before migration work, confirm
  the existing `roles.role_name` values and exact constraints; preserve them without a duplicate
  role catalog.
- **Administrator bootstrap**: Define how the first local/test Administrator is provisioned
  without a reusable default password or committed secret. Define production bootstrap separately
  before any production Administrator account exists.

### Resolve Before Production or Real-Client Data

- **Scale and availability**: One million registered accounts is not one million simultaneous
  users. Establish peak concurrency, request throughput, latency objectives, uptime, backup,
  restore, and incident-response targets, then validate with synthetic staging load tests. Do not
  claim capacity from account count alone.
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
