# Tasks: Customer Service Request Workflow

**Input**: Design documents from `/specs/001-service-request-workflow/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, and
`quickstart.md`

**Tests**: Required by the user and constitution for every security policy and for cross-business
isolation, matching, form validation, and status transitions.

**Organization**: Tasks are grouped by user story after shared setup and database/security
foundation. Finish each checkbox as one small change and commit it separately.

**Scope boundary**: Includes the previously confirmed automatic assignment flow and synthetic
local/test Technician fixtures only. Excludes payment collection, AI, customer reviews/ratings, and
real Technician screening or verification-provider integration.

## Format and Role Tags

Every task uses `- [ ] T### [P?] [US#?] [Role?] action and exact file path`. `[P]` means the task
touches independent files and can run in parallel after its stated prerequisites. User story tasks
always include `[US1]`, `[US2]`, or `[US3]`; role tags identify the affected actor when relevant.

## Phase 1: Setup

**Purpose**: Create the minimal runnable application, local database configuration, and test tools.
Do not add customer, Technician, or Administrator screens in this phase.

- [ ] T001 Initialize the npm project and add the constitution-required runtime packages in `package.json` and `package-lock.json`.
- [ ] T002 Configure Vite, strict TypeScript, ESLint, and lint/typecheck/build scripts in `vite.config.ts`, `tsconfig.json`, `eslint.config.js`, and `package.json`.
- [ ] T003 Add the minimal React entry shell and global styles in `src/main.tsx`, `src/App.tsx`, and `src/styles/base.css`.
- [ ] T004 Configure local Supabase and add variable names with empty values only in `supabase/config.toml` and `.env.example`; never add secret values.
- [ ] T005 Configure Vitest and Testing Library and add one passing render smoke test in `vitest.config.ts`, `tests/setup.ts`, and `tests/unit/app.test.tsx`.

**Checkpoint**: Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test:unit`, and
`npm run build`. Confirm the local Supabase CLI is available with `npx supabase --version`.

---

## Phase 2: Foundational Database and Security

**Purpose**: Complete migrations, grants, RLS, and direct-database security tests before creating
any screens. This phase blocks every user story.

- [ ] T006 Confirm the exact canonical `roles.role_name` values and obtain approved CAD prices and risk tiers for all published services; record decisions and the compatibility check in `specs/001-service-request-workflow/plan.md` and `supabase/README.md`.
- [ ] T007 Add the versioned roles, businesses, and one-Customer-per-business profile migration in `supabase/migrations/20261018000100_roles_businesses_profiles.sql`; stop if the existing role schema is incompatible.
- [ ] T008 Add the versioned fixed-price CAD catalog migration and constraints in `supabase/migrations/20261018000200_service_catalog.sql`.
- [ ] T009 Add service request, assignment, status-history, and Administrator audit tables, keys, indexes, and status constraints in `supabase/migrations/20261018000300_request_and_audit_tables.sql`.
- [ ] T010 Add canonical role rows, approved catalog offerings, and synthetic non-production-only data in `supabase/seed.sql`; do not seed reusable passwords or real client data.
- [ ] T011 Add least-privilege grants and separate operation-specific RLS policies for `roles`, `businesses`, and `user_profiles` in `supabase/migrations/20261018000400_identity_rls.sql`.
- [ ] T012 Add least-privilege grants and separate operation-specific RLS policies for `service_catalog`, `service_requests`, `request_assignments`, `request_status_history`, and `admin_audit_events` in `supabase/migrations/20261018000500_workflow_rls.sql`.
- [ ] T013 [P] Add pgTAP tests for every `roles` table grant and SELECT/INSERT/UPDATE/DELETE policy in `supabase/tests/roles_rls.test.sql`.
- [ ] T014 [P] Add pgTAP tests for every `businesses` table grant and SELECT/INSERT/UPDATE/DELETE policy, including Customer ownership and Technician-assigned context, in `supabase/tests/businesses_rls.test.sql`.
- [ ] T015 [P] Add pgTAP tests for every `user_profiles` table grant and SELECT/INSERT/UPDATE/DELETE policy, including attempts to alter role and business ownership, in `supabase/tests/user_profiles_rls.test.sql`.
- [ ] T016 [P] Add pgTAP tests for every `service_catalog` table grant and SELECT/INSERT/UPDATE/DELETE policy in `supabase/tests/service_catalog_rls.test.sql`.
- [ ] T017 [P] Add pgTAP tests for every `service_requests` table grant and SELECT/INSERT/UPDATE/DELETE policy for Customer, Technician, Administrator, and anon roles in `supabase/tests/service_requests_rls.test.sql`.
- [ ] T018 [P] Add pgTAP tests for every `request_assignments` table grant and SELECT/INSERT/UPDATE/DELETE policy, including assigned and unassigned Technicians, in `supabase/tests/request_assignments_rls.test.sql`.
- [ ] T019 [P] Add pgTAP tests for every `request_status_history` table grant and SELECT/INSERT/UPDATE/DELETE policy, proving history cannot be edited or deleted, in `supabase/tests/request_status_history_rls.test.sql`.
- [ ] T020 [P] Add pgTAP tests for every `admin_audit_events` table grant and SELECT/INSERT/UPDATE/DELETE policy, proving only the audited Administrator path can read and append events, in `supabase/tests/admin_audit_events_rls.test.sql`.
- [ ] T021 Add direct database cross-business isolation tests for Business A versus Business B reads, guessed IDs, inserts, updates, deletes, and unchanged-row assertions in `supabase/tests/cross_business_isolation.test.sql`.

**Checkpoint**: Before any screen work, run `npx supabase start`, `npx supabase db reset`, and
`npx supabase test db`. Every table policy test and the explicit cross-business isolation suite must
pass; denied writes must also prove the targeted row remains unchanged.

---

## Phase 3: User Story 1 - Customer Submits a Service Request (Priority: P1)

**Goal**: A Customer creates one business account, sees fixed CAD services, submits a request without
payment, and can view its status.

**Independent Test**: With synthetic data, sign up one Customer and business, submit a valid service
request with no payment, and confirm the Customer sees only that business's request in `Submitted`.

### Tests for User Story 1

- [ ] T022 [P] [US1] [Customer] Add pgTAP tests for atomic Customer/business signup, ownership derived from the authenticated user, and rejection of browser-supplied roles in `supabase/tests/customer_signup.test.sql`.
- [ ] T023 [P] [US1] [Customer] Add pgTAP tests for request submission validation, fixed service ownership, `Submitted` initial state, and zero payment fields in `supabase/tests/create_request.test.sql`.
- [ ] T024 [P] [US1] [Customer] Add signup form tests for required business fields, keyboard labels, validation messages, and safe errors in `tests/components/SignUpPage.test.tsx`.
- [ ] T025 [P] [US1] [Customer] Add catalog and request-form tests for CAD prices, missing fields, urgency, optional preferred time, credential warning, and absence of payment collection in `tests/components/CustomerServiceRequest.test.tsx`.

### Implementation for User Story 1

- [ ] T026 [US1] [Customer] Add an atomic signup database operation that creates one business and its Customer profile from `auth.uid()` in `supabase/migrations/20261018000600_customer_signup.sql`.
- [ ] T027 [US1] [Customer] Add the Supabase Auth signup helper and profile-loading flow in `src/lib/auth/signUpCustomer.ts` and `src/context/AuthContext.tsx`.
- [ ] T028 [US1] [Customer] Implement the Customer signup screen and navigation in `src/pages/auth/SignUpPage.tsx` and `src/pages/auth/AuthRoutes.tsx`.
- [ ] T029 [US1] [Customer] Add an authenticated, read-only fixed-price catalog query in `src/lib/service-catalog/listServiceOfferings.ts`.
- [ ] T030 [US1] [Customer] Implement the catalog screen with fixed CAD display and no Technician matching internals in `src/pages/customer/ServicesPage.tsx`.
- [ ] T031 [US1] [Customer] Add the validated request-creation database operation, deriving Customer and business from the protected profile, in `supabase/migrations/20261018000700_create_service_request.sql`.
- [ ] T032 [US1] [Customer] Implement the labeled request form, urgency, optional preferred time/timezone, sensitive-data warning, and no-payment confirmation in `src/components/forms/ServiceRequestForm.tsx` and `src/lib/service-requests/createRequest.ts`.
- [ ] T033 [US1] [Customer] Implement paginated business-owned request list and detail/status-history views in `src/pages/customer/RequestsPage.tsx` and `src/pages/customer/RequestDetailsPage.tsx`.
- [ ] T034 [US1] [Customer] Add role-route navigation guards for Customer screens without treating them as authorization controls in `src/components/routing/RoleRoute.tsx` and `src/App.tsx`.
- [ ] T035 [US1] [Customer] Add the signup-to-request browser test using a synthetic account and assert the request is visible only to its business in `tests/e2e/customer-request.spec.ts`.

**Checkpoint**: Run `npm run test:unit`, `npx supabase test db`, and
`npx playwright test tests/e2e/customer-request.spec.ts`; then run `npm run dev` and submit a
synthetic Customer request in the browser. The request must appear with `Submitted` and no payment
step.

---

## Phase 4: User Story 2 - Plain Assigns a Request (Priority: P2)

**Goal**: Plain automatically assigns a submitted request to an eligible Technician by risk and
experience; an Administrator can inspect the queue but cannot manually assign or override.

**Independent Test**: Use synthetic local-only Technician fixtures at known tiers and workload
counts; verify correct assignment, no-eligible behavior, deterministic tie-breaks, and Administrator
queue visibility.

### Tests for User Story 2

- [ ] T036 [P] [US2] [Technician] Add pgTAP tests using synthetic local fixtures for risk-tier eligibility, fewer-completed-work preference, workload and recency tie-breaks, stable final tie-break, no eligible Technician, and idempotent retry in `supabase/tests/request_matching.test.sql`.
- [ ] T037 [P] [US2] [Administrator] Add pgTAP tests for audited all-request queue reads, redacted fields, unauthorized roles, and denied direct table writes in `supabase/tests/admin_request_queue.test.sql`.

### Implementation for User Story 2

- [ ] T038 [US2] [Technician] Add a deterministic database matching operation that enforces approved risk/experience tiers and tie-breaks, uses only synthetic development eligibility locally, and cannot authorize real work in `supabase/migrations/20261018000800_automatic_assignment.sql`.
- [ ] T039 [US2] [Technician] Update request submission to invoke matching atomically and leave unmatched requests `Submitted` in `supabase/migrations/20261018000900_match_on_request_submission.sql`.
- [ ] T040 [US2] [Administrator] Add an audited, role-checked Administrator request-queue read operation in `supabase/migrations/20261018001000_admin_request_queue.sql`.
- [ ] T041 [P] [US2] [Administrator] Add queue loading, empty, error, pagination, and no-eligible-match component tests in `tests/components/AdminRequestQueue.test.tsx`.
- [ ] T042 [US2] [Administrator] Implement the paginated Administrator queue with no assign or override control in `src/pages/admin/RequestsPage.tsx` and `src/components/service-requests/AdminRequestQueue.tsx`.
- [ ] T043 [US2] [Administrator] Add the Administrator route guard for navigation only in `src/pages/admin/AdminRoutes.tsx`; retain database authorization for all queue data.
- [ ] T044 [US2] [Administrator] Add an end-to-end test that submits a synthetic request, checks automatic eligible assignment and unmatched behavior, and verifies the Administrator cannot override it in `tests/e2e/automatic-assignment.spec.ts`.

**Checkpoint**: Run `npx supabase test db`, `npm run test:unit`, and
`npx playwright test tests/e2e/automatic-assignment.spec.ts`; then inspect an assigned and an
unmatched synthetic request locally. No real verification provider or Administrator technician
verification screen is part of this phase.

---

## Phase 5: User Story 3 - Technician Progresses Work (Priority: P3)

**Goal**: An assigned Technician moves a request through `In progress` to `Completed`; its Customer
can see each status and immutable history entry.

**Independent Test**: With an automatically assigned synthetic request, progress and complete it as
the assigned Technician; verify an unrelated Technician is denied and the owning Customer sees the
updated history.

### Tests for User Story 3

- [ ] T045 [P] [US3] [Technician] Add pgTAP tests for allowed assigned-Technician transitions, wrong Technician denial, out-of-order transition denial, immutable history, correct actor/time, and idempotent retry in `supabase/tests/request_status_transitions.test.sql`.
- [ ] T046 [P] [US3] [Technician] Add status-action service tests for success, stale state, permission errors, and safe user feedback in `tests/unit/serviceRequests/updateStatus.test.ts`.

### Implementation for User Story 3

- [ ] T047 [US3] [Technician] Add the atomic status transition operation that appends exactly one history record in `supabase/migrations/20261018001100_request_status_transitions.sql`.
- [ ] T048 [US3] [Technician] Implement the assigned-Technician status action service in `src/lib/service-requests/updateRequestStatus.ts`.
- [ ] T049 [US3] [Technician] Implement assigned-request list/detail screens with only valid next actions in `src/pages/technician/RequestsPage.tsx` and `src/pages/technician/RequestDetailsPage.tsx`.
- [ ] T050 [US3] [Customer] Display the owning Customer's status timeline without sensitive history data in `src/components/service-requests/RequestStatusHistory.tsx` and `src/pages/customer/RequestDetailsPage.tsx`.
- [ ] T051 [US3] [Technician] Add the end-to-end Technician progress test, including denial for a Technician assigned to a different request, in `tests/e2e/technician-request-progress.spec.ts`.

**Checkpoint**: Run `npx supabase test db`, `npm run test:unit`, and
`npx playwright test tests/e2e/technician-request-progress.spec.ts`; then verify the Technician and
owning Customer see the same final status and exactly one history record per transition.

---

## Phase 6: Polish and Cross-Cutting Validation

**Purpose**: Verify usability, bounded data access, and all merge gates without broadening product
scope.

- [ ] T052 [P] Add pagination and RLS-filter query-plan checks using large synthetic datasets in `supabase/tests/request_list_pagination.test.sql`.
- [ ] T053 [P] Add keyboard navigation, visible focus, labeled fields, and mobile viewport checks for Customer, Technician, and Administrator flows in `tests/e2e/accessibility-and-responsive.spec.ts`.
- [ ] T054 Run the full lint, typecheck, unit, per-table pgTAP, E2E, and build gates and update the tested command sequence in `specs/001-service-request-workflow/quickstart.md`.

**Checkpoint**: Run `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npx supabase test db`,
`npm run test:e2e`, and `npm run build`. These tests use synthetic data only. This checkpoint does
not certify one-million-account capacity; peak concurrency and production load targets remain
open before any capacity claim.

---

## Dependencies and Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No prerequisites; produces a runnable web shell and test commands.
- **Foundational (Phase 2)**: Depends on Setup. All migrations, grants, RLS policies, per-table
  policy tests, and cross-business isolation tests block every screen and user story.
- **User Story 1 (Phase 3)**: Starts only after Phase 2 passes; independently delivers Customer
  signup, catalog, request submission, and status visibility.
- **User Story 2 (Phase 4)**: Depends on User Story 1 because assignment runs when a request is
  submitted. It adds system matching and the audited Administrator queue.
- **User Story 3 (Phase 5)**: Depends on User Story 2 because a Technician must receive an
  assignment before progressing work.
- **Polish (Phase 6)**: Depends on all three user stories.

### User Story Dependencies

- **US1 (P1)**: No story dependency after the database foundation.
- **US2 (P2)**: Depends on US1 request creation and its transactional database operation.
- **US3 (P3)**: Depends on US2 assignment to an eligible synthetic Technician.

### Parallel Opportunities

- After T011-T012, T014-T020 are separate table-policy test files and may be authored in parallel;
  T021 follows them to add the cross-table tenant isolation assertions.
- In US1, T024-T025 are independent component tests after the database operation contracts exist;
  catalog and signup work can proceed on separate files after shared setup.
- In US2, T036-T037 are independent database test files; matching and Administrator queue work can
  proceed separately after their own tests, but the final browser journey depends on both.
- In US3, T045-T046 are independent tests; the Technician service and Customer history component
  touch separate files after the transition contract is fixed.
- The task owner is a solo developer: parallel markers identify independent work only and do not
  require parallel execution.

## Parallel Execution Examples

```text
Phase 2 after RLS migrations:
T013 roles_rls.test.sql
T014 businesses_rls.test.sql
T015 user_profiles_rls.test.sql
T016 service_catalog_rls.test.sql
T017 service_requests_rls.test.sql
T018 request_assignments_rls.test.sql
T019 request_status_history_rls.test.sql
T020 admin_audit_events_rls.test.sql
```

```text
User Story 2 tests:
T036 supabase/tests/request_matching.test.sql
T037 supabase/tests/admin_request_queue.test.sql
```

## Implementation Strategy

### MVP First

1. Finish Setup and the complete database/security foundation before any screen.
2. Deliver User Story 1 and stop at its checkpoint: a Customer can submit and track a request with
   database-enforced business isolation and no payment step.
3. Add User Story 2 for automatic assignment and the read-only Administrator queue.
4. Add User Story 3 for Technician progress and Customer-visible status history.
5. Do not use real client data or enable production Technician work as part of this MVP.

### Incremental Delivery

Each phase has an exact local run/test checkpoint and can be committed separately. Do not combine
unrelated tasks or skip a failed database policy test to reach UI work. No task in this plan adds
payments, AI, customer reviews, or real third-party Technician verification.

## Notes

- Every checkbox task is intended to fit one focused work session and one commit.
- Every task has a sequential ID, required story label where applicable, role tag where relevant,
  and an exact target path.
- The eight table-specific pgTAP tasks test each table's grants and SELECT/INSERT/UPDATE/DELETE
  policies; the separate cross-business test proves tenant isolation before screens.
- The synthetic Technician eligibility fixture exists only in local/test data; no verification
  provider integration or Administrator verification UI is included.
- Matching remains included because the user explicitly confirmed automatic assignment after the
  earlier scope question; the spec's FR-016 exclusion was removed to match that decision.