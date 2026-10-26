# Research: Customer Service Request Workflow

**Feature**: [spec.md](spec.md)
**Plan**: [plan.md](plan.md)
**Date**: 2026-10-17

## Decision: Use deterministic software assignment, not Administrator selection

**Decision**: On request submission, a development-verified Technician must meet the service's
minimum experience tier. Among eligible Technicians, select the one with the fewest open requests
(`Assigned` or `In progress`); break ties by stable Technician ID. Record `rule v1` and the open
request count for every eligible candidate. If no Technician qualifies, transition the request to
`Awaiting assignment` and retry automatically when eligibility changes. Administrators have no
assignment override. Customer reviews and ratings are out of scope.

**Rationale**: The confirmed Phase 4 requirement uses a simple, auditable load-balancing rule while
respecting the service's minimum experience tier. Stable-ID tie-breaking makes decisions
deterministic, and the candidate-count audit supports later review without enabling manual
assignment.

**Alternatives considered**: Administrator chooses an assignee (rejected: conflicts with the
constitution); round-robin regardless of risk (rejected: could assign work outside experience);
highest review score (rejected: reviews/ratings are out of scope and new Technicians have no review
history).

The service eligibility matrix is confirmed in [plan.md](plan.md): Standard and Experienced
Technicians may receive Network Check; the other initial services require Experienced.

## Decision: Read authorization roles from a protected database profile

**Decision**: Use `auth.uid()` to identify the signed-in principal and resolve the canonical role
from a protected profile row referencing the existing `roles.role_name`. Browser-supplied role,
business, verification, and experience fields are never authorization evidence. Do not trust
user-editable Auth metadata for authorization. Customer signup can create a Customer/business pair
through one narrowly scoped trusted database operation; Technician and Administrator provisioning
uses a separate trusted, development-only operation.

**Rationale**: A database-controlled role source supports RLS and prevents a user from granting
themselves Administrator or Technician privileges through browser requests. It also enforces the
one-Customer-per-business rule in the database.

**Alternatives considered**: Route guards or client-side role state (rejected: navigation is not a
security boundary); user-editable Auth metadata (rejected: the authenticated user can change it);
duplicating a new role table without checking the existing schema (rejected: role names must match
the constitution's `roles.role_name`).

**Repository finding**: This checkout has no `supabase/` project or database schema. Confirm the
existing hosted/local `roles` table and its exact values before writing migrations. Do not ship a
second role catalog.

## Decision: Apply grants and RLS together, and prove both with pgTAP

**Decision**: Every exposed table gets RLS, explicit least-privilege grants, and a pgTAP suite that
tests allowed and denied operations for `anon` and `authenticated`. Table access is denied by
default; users receive no direct write permission for protected role, business ownership,
assignment, status, or audit fields. Narrow database functions perform only the operations that
need atomic privileged changes, validate the caller, pin `search_path`, qualify object names, and
are not executable by `PUBLIC` or `anon`.

**Rationale**: Supabase documents that grants and policies are separate checks, and that existing
default grants can remain even after adding RLS. Its RLS guidance recommends a policy suite for
each secured table and `supabase test db`. A missing grant or policy can expose records or make
updates silently affect zero rows.

**Alternatives considered**: RLS without reviewing grants (rejected: grants may still permit
operations); broad `FOR ALL` policies (rejected: hard to audit per-operation intent); tests that
only exercise route guards (rejected: they do not test direct Data API access).

## Decision: Prefer the specific Canada Central region for hosted data

**Decision**: Select Canada Central (`ca-central-1`) for a hosted Supabase project when available
for the chosen plan. Local development uses the Supabase CLI. Verify the selected region for
database, backups, Auth, logs, and any enabled add-on before using real data.

**Rationale**: Supabase's current region documentation lists Canada (Central), `ca-central-1`, as a
specific region. The same documentation cautions that region selection is a data-location control,
not proof of regulatory compliance.

**Alternatives considered**: A general Americas region (rejected: it does not promise a specific
Canadian jurisdiction); a different region (rejected unless availability, latency, or legal review
requires it).

## Decision: Treat one million registered accounts as a target, not a capacity guarantee

**Decision**: Design for one million total registered accounts with indexes on RLS predicates and
request-list ordering, and paginate list screens. Do not claim production readiness from account
count alone. Define peak concurrency, request throughput, response-time targets, and a workload
profile before load testing or sizing production compute. Load-test a staging project with synthetic
data and monitor database/query plans before any real-client launch.

**Rationale**: Supabase documents compute tiers, connection and pooler limits, and recommends
staging load tests and observability when estimating compute needs. RLS cost depends on rows scanned;
the RLS performance guidance recommends indexing policy filter columns, filtering client queries,
and measuring actual plans. Registered accounts do not determine simultaneous load.

**Alternatives considered**: Equating one million registered users with one million concurrent
users (rejected: unsupported by the clarification); promising a fixed response time without a
workload definition (rejected: no evidence or agreed SLO); selecting compute from account count
alone (rejected: workload, query shape, and connection use also determine capacity).

## Decision: Use database-level RLS tests plus one browser E2E tool

**Decision**: Use pgTAP for per-table RLS/grant tests, Vitest and Testing Library for form and
matching behavior, and Playwright for the end-to-end Customer-to-Technician workflow and role-route
behavior. Keep all test identities and request content synthetic.

**Rationale**: Database policy tests detect cross-business leaks even when a user bypasses the UI.
Unit/component tests cheaply cover deterministic matching and validation. A single browser tool is
justified because the workflow crosses three authenticated roles and includes route navigation and
visible status changes.

**Alternatives considered**: Browser-only security tests (rejected: cannot establish per-table
database policy behavior); multiple E2E tools (rejected: redundant for this small application);
manual button checks (rejected: not repeatable and not a merge gate).

## References

- [Supabase available regions](https://supabase.com/docs/guides/platform/regions)
- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase RLS performance](https://supabase.com/docs/guides/database/postgres/row-level-security-performance)
- [Supabase local development](https://supabase.com/docs/guides/local-development/overview)
- [Supabase database testing overview](https://supabase.com/docs/guides/local-development/testing/overview)
- [Supabase compute and disk](https://supabase.com/docs/guides/platform/compute-add-ons)