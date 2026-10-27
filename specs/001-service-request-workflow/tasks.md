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

- [X] T001 Initialize the npm project and add the constitution-required runtime packages in `package.json` and `package-lock.json`.
- [X] T002 Configure Vite, strict TypeScript, ESLint, and lint/typecheck/build scripts in `vite.config.ts`, `tsconfig.json`, `eslint.config.mjs`, and `package.json`.
- [X] T003 Add the minimal Vite HTML entry and React shell with global styles in `index.html`, `src/main.tsx`, `src/App.tsx`, and `src/styles/base.css`.
- [X] T004 Configure local Supabase and add variable names with empty values only in `supabase/config.toml` and `.env.example`; never add secret values.
- [X] T005 Configure Vitest and add a server-rendered React smoke test with no DOM simulator in `vitest.config.ts` and `tests/unit/app.test.tsx`.

**Checkpoint**: Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test:unit`, and
`npm run build`. Confirm the local Supabase CLI is available with `npx supabase --version`.

---

## Phase 2: Foundational Database and Security

**Purpose**: Complete migrations, grants, RLS, and direct-database security tests before creating
any screens. This phase blocks every user story.

- [X] T006 Decision gate: record urgency (`Low`, `Normal`, `Urgent`; display/sort only, no timers or SLAs), optional preferred-time timestamp in the business time zone (preference, not booking), Administrator bootstrap paths, canonical roles, and the approved development prices ($90 New Employee Setup, $45 Account and Password Recovery, $95 Network Check CAD before tax) in `specs/001-service-request-workflow/plan.md`; record the approved service eligibility matrix (Standard and Experienced for read-only Network Check; Experienced only for Account and Password Recovery and New Employee Setup) before dependent tasks.
- [X] T007 Add the versioned roles, businesses, and one-Customer-per-business profile migration in `supabase/migrations/20261018000100_roles_businesses_profiles.sql`; stop if the existing role schema is incompatible.
- [X] T008 Add the versioned fixed-price CAD catalog migration and constraints in `supabase/migrations/20261018000200_service_catalog.sql`.
- [X] T009 Add service request, assignment, status-history, and Administrator audit tables, keys, indexes, and status constraints in `supabase/migrations/20261018000300_request_and_audit_tables.sql`.
- [X] T010 [Administrator, Technician] Add canonical role/catalog seed data and implement the local-only idempotent seed script in `supabase/seed.sql`, `scripts/seed-dev.mjs`, and `tests/seed/seed-dev.test.mjs`; register `npm run seed:dev` and `npm run test:seed` in `package.json`; provision exactly one Administrator, two Standard and two Experienced Technicians marked `dev_verified` for synthetic local tests, with Network Check permitted to both tiers and the other two services Experienced-only; require a positively identified `localhost` or `127.0.0.1` target AND `ALLOW_DEV_SEED=true`, exiting non-zero without writes if either check fails or target detection is uncertain; test local success, hosted/production refusal, missing opt-in refusal, and duplicate-free rerun; exclude the script from production builds and deployment.
- [X] T011 [P] [Customer, Technician, Administrator] Write pgTAP tests for `roles` grants and SELECT/INSERT/UPDATE/DELETE behavior in `supabase/tests/roles_rls.test.sql`; run before policies and record expected red failures for allowed access or denied writes.
- [X] T012 [P] [Customer, Technician, Administrator] Write pgTAP tests for `businesses` grants and SELECT/INSERT/UPDATE/DELETE behavior, including Customer ownership and assigned-Technician context, in `supabase/tests/businesses_rls.test.sql`; run before policies and record expected red failures.
- [X] T013 [P] [Customer, Technician, Administrator] Write pgTAP tests for `user_profiles` grants and SELECT/INSERT/UPDATE/DELETE behavior, including role/business tampering and Technician attempts to read/write `technician_tier` or `dev_verified`, in `supabase/tests/user_profiles_rls.test.sql`; run before policies and record expected red failures.
- [X] T014 [P] [Customer, Technician, Administrator] Write pgTAP tests for `service_catalog` grants and SELECT/INSERT/UPDATE/DELETE behavior in `supabase/tests/service_catalog_rls.test.sql`; run before policies and record expected red failures.
- [X] T015 [P] [Customer, Technician, Administrator] Write pgTAP tests for `service_requests` grants and SELECT/INSERT/UPDATE/DELETE behavior for Customer, Technician, Administrator, and anon in `supabase/tests/service_requests_rls.test.sql`; run before policies and record expected red failures.
- [X] T016 [P] [Technician, Administrator] Write pgTAP tests for `request_assignments` grants and SELECT/INSERT/UPDATE/DELETE behavior, including assigned/unassigned Technician access and denied Administrator writes, in `supabase/tests/request_assignments_rls.test.sql`; run before policies and record expected red failures.
- [X] T017 [P] [Customer, Technician, Administrator] Write pgTAP tests for `request_status_history` grants and SELECT/INSERT/UPDATE/DELETE behavior, proving history is append-only, in `supabase/tests/request_status_history_rls.test.sql`; run before policies and record expected red failures.
- [X] T018 [P] [Administrator] Write pgTAP tests for `admin_audit_events` grants and SELECT/INSERT/UPDATE/DELETE behavior, proving only the audited Administrator path can read and trusted operations can append, in `supabase/tests/admin_audit_events_rls.test.sql`; run before policies and record expected red failures.
- [X] T019 Add least-privilege grants and separate operation-specific RLS policies for `roles`, `businesses`, and `user_profiles` in `supabase/migrations/20261018000400_identity_rls.sql`.
- [X] T020 Add least-privilege grants and separate operation-specific RLS policies for `service_catalog`, `service_requests`, `request_assignments`, `request_status_history`, and `admin_audit_events` in `supabase/migrations/20261018000500_workflow_rls.sql`.
- [X] T021 [Customer] Add direct database cross-business isolation tests for Business A versus Business B reads, guessed IDs, inserts, updates, deletes, and unchanged-row assertions in `supabase/tests/cross_business_isolation.test.sql`.

**Checkpoint**: Verified 2026-10-25. `npx supabase start` and `npx supabase db reset` succeeded;
all eight T011-T018 suites failed as expected on migration version `20261018000300` (94 assertions,
with failures demonstrating missing grants/policies). After applying T019-T020, `npx supabase test
db` passed all 9 suites and 106 assertions, including T021; `npm run test:seed` passed 5 tests, the
guarded `npm run seed:dev` succeeded twice without duplicate accounts, and a hosted-target refusal
was verified. Denied writes assert unchanged protected rows. All Phase 2 suites and seed checks
must pass before any screen task begins.

---

## Phase 3: User Story 1 - Customer Submits a Service Request (Priority: P1)

**Goal**: A Customer creates one business account, sees fixed CAD services, submits a request without
payment, and can view its status.

**Independent Test**: With synthetic data, sign up one Customer and business, submit a valid service
request with no payment, and confirm the Customer sees only that business's request in `Submitted`.

### Tests for User Story 1

- [X] T022 [P] [US1] [Customer] Add pgTAP tests for atomic Customer/business signup, ownership derived from the authenticated user, and rejection of browser-supplied roles in `supabase/tests/customer_signup.test.sql`.
- [X] T023 [P] [US1] [Customer] Add pgTAP tests for request submission validation, fixed service ownership, `Submitted` initial state, and zero payment fields in `supabase/tests/create_request.test.sql`.
- [X] T024 [P] [US1] [Customer] Add signup form tests for required business fields, keyboard labels, validation messages, and safe errors in `tests/components/SignUpPage.test.tsx`.
- [X] T025 [P] [US1] [Customer] Add catalog and request-form tests for CAD prices, missing fields, urgency, optional preferred time, credential warning, absence of payment collection, and Network Check read-only/no-credentials behavior in `tests/components/CustomerServiceRequest.test.tsx`.

### Implementation for User Story 1

- [X] T026 [US1] [Customer] Add an atomic signup database operation that creates one business and its Customer profile from `auth.uid()` in `supabase/migrations/20261018000600_customer_signup.sql`.
- [X] T027 [US1] [Customer] Add the Supabase Auth signup helper and profile-loading flow in `src/lib/auth/signUpCustomer.ts` and `src/context/AuthContext.tsx`.
- [X] T028 [US1] [Customer] Implement the Customer signup screen and navigation in `src/pages/auth/SignUpPage.tsx` and `src/pages/auth/AuthRoutes.tsx`.
- [X] T029 [US1] [Customer] Add an authenticated, read-only fixed-price catalog query in `src/lib/service-catalog/listServiceOfferings.ts`.
- [X] T030 [US1] [Customer] Implement the catalog screen with fixed CAD display and no Technician matching internals in `src/pages/customer/ServicesPage.tsx`.
- [X] T031 [US1] [Customer] Add the validated request-creation database operation, deriving Customer and business from the protected profile, in `supabase/migrations/20261018000700_create_service_request.sql`.
- [X] T032 [US1] [Customer] Implement the labeled request form, urgency, optional preferred time/timezone, sensitive-data warning, and no-payment confirmation in `src/components/forms/ServiceRequestForm.tsx` and `src/lib/service-requests/createRequest.ts`.
- [X] T033 [US1] [Customer] Implement paginated business-owned request list and detail/status-history views in `src/pages/customer/RequestsPage.tsx` and `src/pages/customer/RequestDetailsPage.tsx`.
- [X] T034 [US1] [Customer] Add role-route navigation guards for Customer screens without treating them as authorization controls in `src/components/routing/RoleRoute.tsx` and `src/App.tsx`.
- [X] T035 [US1] [Customer] Add the signup-to-request browser test using a synthetic account and assert the request is visible only to its business in `tests/e2e/customer-request.spec.ts`.

**Checkpoint**: Verified 2026-10-25. `npm run test:unit` passes all 13 tests; `npx supabase test
db` passes all 11 suites and 133 assertions; `npm run test:e2e` passes the synthetic signup-to-request
workflow and verifies a second business sees an empty request list. The browser confirms request
receipt, the preferred-time disclaimer, no payment step, and the automatic status through the
request list.

---

## Phase 4: User Story 2 - Plain Assigns a Request (Priority: P2)

**Goal**: Plain assigns to the eligible Technician with the fewest open requests using atomic
database matching; Administrators can view decisions and audit records but cannot assign or reassign.

**Independent Test**: Use eligible local-only Technician fixtures with known open-request counts;
verify fewest-open assignment, stable-ID ties, no-eligible awaiting state, rule-v1 count auditing,
automatic retry, and denied Administrator assignment writes.

### Tests for User Story 2

- [X] T036 [P] [US2] [Technician] Add unit tests in `tests/unit/matching/assignTechnician.test.ts` proving a Standard Technician can receive Network Check, cannot receive Account and Password Recovery or New Employee Setup, a higher-tier request awaits assignment when only Standard Technicians exist, and among eligible Technicians the fewest-open rule/stable-ID tie-break/no-eligible behavior is correct.
- [X] T037 [P] [US2] [Technician, Administrator] Add database tests that submit concurrent requests and assert candidate open-request counts stay correct, no request is assigned twice, and no two concurrent decisions use stale counts; also deny Administrator INSERT/UPDATE/DELETE on assignment records in `supabase/tests/assignment_concurrency.test.sql` and `supabase/tests/admin_assignment_write_denied.test.sql`.

### Implementation for User Story 2

- [X] T038 [US2] [Technician] Implement FR-009 rule v1 in `supabase/migrations/20261018000800_automatic_assignment.sql`: select the eligible Technician with fewest open requests, tie-break by stable Technician ID, and append an audit record containing all eligible candidates' open-request counts and the selected Technician's count; execute selection and assignment in one transaction with candidate rows locked using `FOR UPDATE` in stable ID order.
- [X] T039 [US2] [Technician] Update request submission and eligibility-change handling to invoke atomic assignment; move no-eligible requests to `Awaiting assignment`, retry automatically when eligibility changes, and configure the read-only alert threshold with a 15-minute default in `supabase/migrations/20261018000900_match_on_request_submission.sql`.
- [X] T040 [US2] [Administrator] Add role-checked, read-only Administrator operations for all requests, assignment decisions, audit records, and requests past the configurable awaiting-assignment threshold in `supabase/migrations/20261018001000_admin_request_queue.sql`.
- [X] T041 [P] [US2] [Administrator] Add queue loading, empty, error, pagination, aged-alert, audit-event, and no-assignment-control component tests in `tests/components/AdminRequestQueue.test.tsx`.
- [X] T042 [US2] [Administrator] Implement the paginated read-only Administrator request, audit-event, and aged-awaiting alert views without assign/reassign controls in `src/pages/admin/RequestsPage.tsx` and `src/components/service-requests/AdminRequestQueue.tsx`.
- [X] T043 [US2] [Administrator] Add the Administrator route guard for navigation only in `src/pages/admin/AdminRoutes.tsx`; retain database authorization for all queue data.
- [X] T044 [US2] [Administrator] Add an end-to-end test that submits concurrent synthetic requests, checks rule-v1 assignment and unmatched retry behavior, and verifies UI/API assignment and reassignment attempts by Administrator are denied in `tests/e2e/automatic-assignment.spec.ts`.

**Checkpoint**: Verified 2026-10-25. `npx supabase test db` passes all 13 suites and 163
assertions; `npm run test:unit` passes all 26 tests; `npm run test:e2e` passes both browser workflows,
including concurrent submissions, candidate-count auditing, no-match retry, and denied
Administrator assignment writes. `npm run typecheck`, `npm run lint`, `npm run test:seed`, and
`npm run build` pass. Assigned and `Awaiting assignment` states, the read-only Administrator queue,
and the 15-minute default alert are covered with synthetic local data. No real verification provider
or verification screen is part of this phase.

---

## Phase 5: User Story 3 - Technician Progresses Work (Priority: P3)

**Goal**: An assigned Technician moves a request through `In progress` to `Completed`; its Customer
can see each status and immutable history entry.

**Independent Test**: With an automatically assigned synthetic request, progress and complete it as
the assigned Technician; verify an unrelated Technician is denied and the owning Customer sees the
updated history.

### Tests for User Story 3

- [X] T045 [P] [US3] [Technician] Add pgTAP tests for allowed assigned-Technician transitions, wrong Technician denial, out-of-order transition denial, immutable history, correct actor/time, and idempotent retry in `supabase/tests/request_status_transitions.test.sql`.
- [X] T046 [P] [US3] [Technician] Add status-action service tests for success, stale state, permission errors, and safe user feedback in `tests/unit/serviceRequests/updateStatus.test.ts`.

### Implementation for User Story 3

- [X] T047 [US3] [Technician] Add the atomic status transition operation that appends exactly one history record in `supabase/migrations/20261018001100_request_status_transitions.sql`.
- [X] T048 [US3] [Technician] Implement the assigned-Technician status action service in `src/lib/service-requests/updateRequestStatus.ts`.
- [X] T049 [US3] [Technician] Implement assigned-request list/detail screens with only valid next actions in `src/pages/technician/RequestsPage.tsx` and `src/pages/technician/RequestDetailsPage.tsx`.
- [X] T050 [US3] [Customer] Display the owning Customer's status timeline without sensitive history data in `src/components/service-requests/RequestStatusHistory.tsx` and `src/pages/customer/RequestDetailsPage.tsx`.
- [X] T051 [US3] [Technician] Add the end-to-end Technician progress test, including denial for a Technician assigned to a different request, in `tests/e2e/technician-request-progress.spec.ts`.

**Checkpoint**: Verified 2026-10-26. `npx supabase test db` passes all 14 suites and 183
assertions, including authorized transitions, wrong-Technician denial, idempotent retries, history
immutability, and actor/time checks. `npm run test:unit` passes all 33 tests;
`npm run test:e2e` passes all three browser workflows, including the Technician progress flow and
the owning Customer's matching final status and four-entry timeline. `npm run typecheck`,
`npm run lint`, and `npm run build` pass.

---

## Phase 6: Polish and Cross-Cutting Validation

**Purpose**: Verify usability, bounded data access, and all merge gates without broadening product
scope.

- [ ] T052 [P] [Customer, Technician, Administrator] Seed exactly 500 businesses, 5,000 users, and 50,000 service requests and run 20 concurrent k6 virtual users for 15 minutes against request-list and status views on the staging Supabase project in a Canadian region using the production-planned plan tier; assert p95 under 500 ms and error rate under 1%, then as supporting sub-steps inspect indexes and query plans in `supabase/seed/load-profile.sql`, `tests/load/request-views.js`, and `supabase/tests/request_list_pagination.test.sql`; a local run is smoke-only and does not satisfy SC-007. The guarded seed, k6 test, and pagination suite are prepared; the hosted run still needs an approved empty staging project, region, and production plan tier.
- [X] T053 [P] [Customer, Technician, Administrator] Add keyboard navigation, visible focus, labeled fields, and mobile viewport checks for all role flows in `tests/e2e/accessibility-and-responsive.spec.ts`.
- [X] T054 Run the full lint, typecheck, unit, per-table pgTAP, E2E, and build gates and update the tested command sequence in `specs/001-service-request-workflow/quickstart.md`.
- [ ] T055 [P] [Customer] After implementation, run a moderated usability session with 10 representative staff members from small offices; record whether at least 9/10 complete request creation in five minutes and at least 9/10 identify status/next step without help in `specs/001-service-request-workflow/usability-results.md`; this is post-implementation validation and does not block code completion. Not run: real participants and moderated session results are not available; no results are fabricated.

**Checkpoint**: Run `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npx supabase test db`,
`npm run test:e2e`, and `npm run build`. These tests use synthetic data only. This checkpoint does
not certify capacity beyond SC-007's exact staging profile. Run T052 on the specified staging
project; use local runs only as smoke checks. T055 occurs after implementation and does not block
code completion.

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
- In US2, T036 is a deterministic unit-test file and T037 contains independent database concurrency
  and Administrator-write-denial suites; both precede the matching migration, and the final browser
  journey depends on assignment and queue behavior.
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
T036 tests/unit/matching/assignTechnician.test.ts
T037 supabase/tests/assignment_concurrency.test.sql
T037 supabase/tests/admin_assignment_write_denied.test.sql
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