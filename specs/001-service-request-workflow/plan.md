# Implementation Plan: Customer Service Request Workflow

**Branch**: `001-service-request-workflow` | **Date**: 2026-10-17 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `spec.md`; assignment, scale, role cardinality, and
experience-priority decisions are recorded in its Clarifications section.

## Summary

Plain's first slice lets one Customer create a business, select a fixed-price CAD service, submit a
request without paying, and track it through completion. Plain assigns each new request to an
eligible Technician with the fewest open requests; an Administrator may override an assignment
with a reason and an audit record. Technicians see only assigned work; Administrators can review
all requests. A local/development-only seed script provisions synthetic eligible Technicians. All
test data is synthetic. This creates the first complete service workflow while preserving
database-enforced privacy and a durable status audit trail.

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
| Testing Library and user-event | Exercise rendered controls and realistic keyboard/form interactions without browser-level test overhead. |
| Playwright | One cross-role browser workflow is justified for sign-up, request submission, assignment, status updates, and route behavior. |
| k6 | Measures the required 500-business/5,000-user/50,000-request workload at 20 concurrent users against the 500 ms p95 target. |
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

**Performance Goals**: Seed exactly 500 businesses, 5,000 users, and 50,000 service requests in the
target environment. With 20 concurrent users, request-list and status-view data requests must
complete in under 500 ms at the 95th percentile. No capacity claim beyond this measured workload is
implied. Use indexed, paginated request lists and record the target environment and measurement
results.

**Constraints**: No payments, customer reviews/ratings, real third-party verification, AI, or
multiple Customer users per business. Skill-based, rating-based, and AI-assisted matching are out
of scope for this slice. No real client data. Technician eligibility in local tests is synthetic
and development-only. RLS and least grants precede feature queries. No role or business ownership
changes from browser-controlled fields. Secrets remain outside the repository and client bundle,
except the Supabase anon key.

**Scale/Scope**: One million registered accounts total, not one million concurrent users; Canadian
small businesses with 5 to 100 staff; one Customer per business; Customer, Technician, and
Administrator roles; a short fixed-price service catalog; one request workflow.

## Decisions Confirmed (2026-10-20)

- **Assignment**: The system assigns a new request to an eligible Technician with the fewest open
  requests. Ties use stable Technician ID. An Administrator may override only with a required
  non-empty reason; the override records actor, previous and new assignee, reason, and time. This is
  a limited correction path, not routine matching. Skill-based, rating-based, and AI-assisted
  matching are out of scope for this slice.
- **Urgency**: The only values are `Low`, `Normal`, and `Urgent`. Urgency is displayed and used for
  sorting only; it creates no timer, deadline, or service-level agreement.
- **Preferred time**: Optional and not a booking. Store it as a timestamp with the business's
  configured time zone; default to the business's own setting.
- **Administrator bootstrap**: In local/development, the guarded seed script provisions the first
  synthetic Administrator and synthetic eligible Technicians. In production, the owner performs a
  documented one-time manual bootstrap. Administrator self-signup is forbidden.
- **Seed safety**: Local/test seed execution must identify the target environment and refuse a
  production target before inserting any synthetic identities or eligibility.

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
  Administrator may override an assignment only with a reason and an audit record. Default matching
  remains software-controlled by the fewest-open-requests rule; override is a limited correction
  path, not routine matching, and is justified to correct operational assignment errors.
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

- **PASS WITH DOCUMENTED EXCEPTION**: Plain automatically assigns by fewest open requests. An
  Administrator may override only with a reason and audit record; this is a limited correction path,
  not the routine matching process. The plan documents the administrative exception as required by
  the minimal-administration principle.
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
- **Service eligibility**: Approve the trusted eligibility criteria for each service and ensure
  only the local/development seed script can set synthetic eligibility. New Technicians may be
  seeded only for low-risk work. The browser cannot set eligibility.
- **No eligible match**: Specify when a `Submitted` request is retried after it has no eligible
  Technician (for example, when a Technician becomes eligible or at a scheduled retry) and what
  operational notice is shown. The Administrator cannot force an assignment.
- **Existing role schema**: There is no schema in this checkout. Before migration work, confirm
  the existing `roles.role_name` values and exact constraints; preserve them without a duplicate
  role catalog.
- **Matching override operations**: Define the allowed override reason length and safe audit
  metadata before implementation. Every override must record actor, previous and new assignee,
  reason, and timestamp.

### Resolve Before Production or Real-Client Data

- **Scale and availability**: SC-007 measures exactly 500 businesses, 5,000 users, and 50,000
  service requests with 20 concurrent users and a request-list/status-view p95 below 500 ms. Record
  the target environment and measured results. This workload is not a guarantee for one million
  accounts or other concurrency levels; production uptime, backup, restore, and incident-response
  targets remain separate release decisions.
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
