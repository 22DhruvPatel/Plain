# Feature Specification: Customer Service Request Workflow

**Feature Branch**: `not created (no before_specify hook configured)`

**Created**: 2026-10-16

**Status**: Draft

**Input**: User description: A small business owner creates an account for their business, chooses a fixed-price service from a short CAD catalog, submits a short request describing the need, urgency, and preferred time without paying, and tracks its status. Plain assigns requests entirely in software to eligible Technicians with the fewest open requests; Administrators can view requests and decisions but cannot assign or reassign. Requests with no eligible Technician await assignment and are retried when eligibility changes. A local-only guarded seed script creates one Administrator and synthetic eligible Technicians. No real client data is used until third-party Technician verification is built in a later feature. Payments, real Technician verification, AI, customer reviews/ratings, advanced matching, Technician decline, Technician availability, timeouts, reassignment, and multiple users per business are out of scope.

## Clarifications

### Session 2026-10-17

- Q: Should this slice allow multiple business users or keep one Customer user per business? → A: Keep one Customer per business; Technicians and Administrators are global roles, not business memberships.

### Session 2026-10-20

- Q: What urgency and preferred-time behavior applies? → A: Urgency is Low, Normal, or Urgent and is displayed and used for sorting only; preferred time is optional, not a booking, and uses a timestamp in the business's configured time zone.
- Q: How are synthetic Technicians and the first Administrator provisioned? → A: A local/development-only seed script creates one Administrator, two Standard and two Experienced synthetic Technicians marked development-verified; it must refuse production targets. The first production Administrator is provisioned by a documented one-time owner-run procedure; Administrator self-signup is not allowed.
- Q: Which services can each Technician tier receive? → A: Standard and Experienced are eligible for read-only Network Check; only Experienced is eligible for Account and Password Recovery and New Employee Setup. Network/firewall configuration changes are out of scope.

### Session 2026-10-21

- Q: How does Plain assign work and can an Administrator change an assignment? → A: The system assigns to the eligible Technician with the fewest open requests; ties use stable Technician ID. Administrators are read-only for assignments.
- Q: What happens when no Technician is eligible? → A: The request enters `Awaiting assignment`; the system retries when a Technician becomes eligible, and a read-only Administrator alert appears after 15 minutes by default.
- Q: Which assignment and onboarding paths are out of scope? → A: Technician decline, availability, timeouts, reassignment, and real Technician verification are out of scope. Local seed data is guarded and never deploys to production.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Customer submits a service request (Priority: P1)

A small business owner creates a Customer account for one business, reviews the short catalog and its
fixed CAD prices, chooses a service, and submits a concise request. The Customer can then find the
request and its current status.

**Why this priority**: Request submission is the first customer-facing value and creates the work
record needed by the Administrator and Technician journeys.

**Independent Test**: Using a new test Customer and synthetic business data, complete account
creation, choose a catalog service, submit the request without payment, and confirm it appears with
its current automatic-matching status.

**Acceptance Scenarios**:

1. **Given** an owner without a Customer account, **When** they create an account for their
   business, **Then** one Customer account is associated with that business.
2. **Given** the service catalog, **When** the Customer reviews it, **Then** each available service
   shows a fixed price in CAD before selection.
3. **Given** a selected service and the request form, **When** the Customer submits the need,
   urgency, and preferred time (or indicates no time preference), **Then** a request is created,
   automatically matched, and no payment is collected.
4. **Given** the Customer has submitted a request, **When** they open their requests, **Then** they
   can see that request and its current status.

---

### User Story 2 - Plain assigns a request and Administrator monitors (Priority: P2)

Plain automatically assigns each submitted request to an eligible Technician. An Administrator can
review the complete request queue, assignment decisions, audit trail, and stale unmatched alerts,
but cannot assign or reassign a Technician.

**Why this priority**: Automatic assignment makes submitted work actionable without creating
recurring manual matching work, as required by the constitution.

**Independent Test**: With synthetic requests and eligible local/test Technicians with known open
request counts, verify that Plain selects the lowest count, breaks ties by stable Technician ID,
records `rule v1` and all eligible candidates' counts, and denies Administrator assignment writes.

**Acceptance Scenarios**:

1. **Given** requests submitted by multiple test businesses, **When** an Administrator opens the
   request queue, **Then** all of those requests are visible to that Administrator.
2. **Given** a `Submitted` request and eligible Technicians with known open-request counts, **When**
  Plain assigns it, **Then** the eligible Technician with the fewest open requests is selected,
  stable Technician ID breaks ties, and the assignment audit record stores `rule v1` and the
  open-request count for every eligible candidate.
3. **Given** an assigned request, **When** an Administrator attempts to assign or reassign it
  through the UI or database API, **Then** the operation is denied and the assignment remains
  unchanged.
4. **Given** a local database at `localhost` or `127.0.0.1` and `ALLOW_DEV_SEED=true`, **When** the
  seed script runs, **Then** it provisions one Administrator and several synthetic eligible
  Technicians; a second run creates no duplicates.
5. **Given** a hosted, production, or unknown database target, or a missing opt-in variable,
  **When** the seed script runs, **Then** it exits non-zero and changes nothing.
6. **Given** no Technician is eligible, **When** Plain evaluates the request, **Then** its status
  becomes `Awaiting assignment`; when eligibility changes, Plain retries assignment automatically.
7. **Given** a request in `Awaiting assignment` for longer than 15 minutes by default, **When** an
  Administrator views the alert list, **Then** the request is visible read-only and cannot be
  assigned manually.

---

### User Story 3 - Technician progresses work and Customer tracks it (Priority: P3)

An assigned Technician reviews their requests, updates a request to `In progress`, and marks it
`Completed`. The Customer can see the resulting status changes.

**Why this priority**: This completes the first end-to-end service workflow and gives both sides a
useful request record without payments or advanced matching. Skill-based, rating-based, and
AI-assisted matching are out of scope for this slice.

**Independent Test**: With a synthetic request assigned to a test Technician, verify that the
Technician can progress and complete it, cannot see unassigned requests, and the owning Customer can
see its updated status.

**Acceptance Scenarios**:

1. **Given** requests assigned and not assigned to a Technician, **When** that Technician opens
   their requests, **Then** only requests assigned to them are visible.
2. **Given** a request with status `Assigned`, **When** its Technician starts work, **Then** its
   status becomes `In progress`.
3. **Given** a request with status `In progress`, **When** its Technician marks it complete,
   **Then** its status becomes `Completed` and the owning Customer can see the new status.
4. **Given** a Customer from another business, **When** they view their requests, **Then** they
   cannot see or access this request or its details.

### Edge Cases

- If a request has no Technician assigned, it enters `Awaiting assignment` and is visible in the
  read-only Administrator queue, but not to any Technician.
- If required request details are missing, the Customer is told what is missing and the request is
  not submitted.
- If the Customer has no preferred time, they can indicate no preference; the request does not
  imply that an appointment has been confirmed.
- If no Technician is eligible for a service, the request enters `Awaiting assignment`; eligibility
  changes trigger an automatic retry, and requests older than the configured alert threshold appear
  in a read-only Administrator list.
- An Administrator cannot assign or reassign a Technician through any route or database operation.
- If a system assignment is retried, the request receives at most one active assignment and its
  status history does not contain duplicate transitions.
- Technician decline, availability, timeouts, and reassignment are out of scope for this slice and
  require a future specification.
- A request form must warn Customers not to enter passwords, credentials, or sensitive personal
  client information.
- Development test accounts, businesses, and requests use synthetic data only. A real customer or
  real client information must not enter this feature before third-party Technician verification is
  available.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST allow a small business owner to create a Customer account associated
  with one business.
- **FR-002**: The system MUST support only one user per business in this feature.
- **FR-003**: The system MUST present fixed-scope, fixed-price services with these development
  catalog prices before tax: New Employee Setup at $90 CAD, Account and Password Recovery at $45
  CAD, and read-only Network Check at $95 CAD. These are display-only prices; no payment is
  collected. Prices must be reconfirmed before launch. Network Check only observes Wi-Fi, speed, and
  signal and produces a report; it makes no configuration changes.
- **FR-004**: The system MUST show the selected service's fixed price in CAD before request
  submission.
- **FR-005**: The system MUST let a Customer submit one request for a selected service with a short
  description of what is needed, urgency (`Low`, `Normal`, or `Urgent`), and an optional preferred
  time stored as a timestamp using the business's configured time zone. Urgency is displayed and
  used for sorting only; it MUST NOT create timers, deadlines, or service-level agreements. A
  preferred time is not a booking.
- **FR-006**: The system MUST create each submitted request with the status `Submitted` and MUST
  NOT collect payment or card details in this feature.
- **FR-007**: A request MUST use only these statuses: `Submitted`, `Awaiting assignment`,
  `Assigned`, `In progress`, and `Completed`. A request moves from `Submitted` to `Assigned` when
  eligible; if none are eligible it moves to `Awaiting assignment`, then automatically to
  `Assigned` when eligibility changes. Work progresses from `Assigned` to `In progress` to
  `Completed`.
- **FR-008**: A Customer MUST be able to view only requests belonging to their own business,
  including each request's current status.
- **FR-009**: The system MUST automatically assign each new `Submitted` request to an eligible
  Technician with the fewest open requests. Ties MUST be resolved by stable Technician ID. The
  append-only assignment audit record MUST contain `rule v1`, the selected Technician's open-request
  count, every eligible candidate's open-request count, and the assignment timestamp. An
  Administrator MUST NOT assign or reassign a Technician through the UI or database API. If no
  Technician is eligible, the request MUST enter `Awaiting assignment`; the system MUST retry
  automatically when eligibility changes. Skill-based, rating-based, and AI-assisted matching are
  out of scope for this slice.
- **FR-010**: The Administrator MUST have a read-only alert list for requests in `Awaiting
  assignment` longer than a configurable threshold whose default is 15 minutes. The alert list MUST
  not provide an assignment action.
- **FR-011**: A local seed script MUST provision exactly one local Administrator, two Standard and
  two Experienced synthetic Technician profiles, and mark them development-verified. The script
  MUST be idempotent. It MUST run only when the database host is positively identified as
  `localhost` or `127.0.0.1` AND `ALLOW_DEV_SEED=true` is set. If either check fails or the
  environment cannot be determined, it MUST exit non-zero without changing data. The script MUST
  NOT be included in production builds or deployment and MUST NOT create real verification results
  or replace third-party screening.
- **FR-012**: A Technician MUST be able to view only requests assigned to them and update an
  assigned request from `Assigned` to `In progress`, then to `Completed`.
- **FR-013**: The owning Customer MUST be able to see request status after each status change.
- **FR-014**: The request form MUST warn Customers not to submit passwords, credentials, or
  sensitive personal client information.
- **FR-015**: All data used to develop and demonstrate this feature MUST be synthetic. Real-client
  onboarding and real client data remain blocked until a later feature provides independent
  third-party Technician verification and applicable onboarding prerequisites are resolved.
- **FR-016**: The system MUST NOT include payment collection, real Technician verification, AI
  features, customer reviews/ratings, skill-based matching, rating-based matching, AI-assisted
  matching, Technician decline, Technician availability, timeouts, reassignment, or multiple users
  per business in this feature. These excluded assignment features require a future specification.
- **FR-017**: Every request status change MUST append an immutable history record containing the
  previous status, new status, actor (user or system), and timestamp. The history MUST NOT contain
  sensitive client details.
- **FR-018**: Eligibility MUST require development-only `dev_verified=true` for synthetic local/test
  Technicians and a `technician_tier` permitted for the selected service. Both fields are stored on
  the Technician profile and set only by the guarded local seed. A Technician MUST NOT be able to
  read or change either field through client queries; Administrators MUST have no feature for
  changing them. Row-level policies and column privileges MUST enforce this restriction. Standard
  Technicians may receive only read-only Network Check; Experienced Technicians may also receive
  Account and Password Recovery and New Employee Setup. Development verification is not real
  screening and cannot authorize real-client work.

### Key Entities *(include if feature involves data)*

- **Customer account**: The account of one business owner, associated with exactly one business.
- **Business**: The clinic, law firm, tax clinic, or other small office whose requests are created
  by its Customer account.
- **Service offering**: A catalog item with a name, fixed scope, and fixed CAD price.
- **Service request**: A Customer's selected service, description, urgency, preferred time,
  submission status, and current assignment.
- **Technician**: A service provider who can view and progress only requests assigned to them; test
  Technicians in this feature use synthetic, development-only verification state and a `Standard`
  or `Experienced` tier set by the local seed script.
- **Assignment**: The relationship between a request and its assigned Technician, including the
  matching system and time of the assignment.
- **Request status history**: An append-only record of each status transition, previous and new
  status, actor, and timestamp.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At least 9 out of 10 representative first-time Customer test participants create a
  business account, choose a service, and submit a request in five minutes or less without help.
- **SC-002**: Every published service price is displayed in CAD before submission, and zero
  payments or card details are collected in this feature.
- **SC-003**: In role-access acceptance tests, Customers see 100% of their own business's test
  requests and zero requests from other businesses; Technicians see 100% of their assigned test
  requests and zero unassigned requests; Administrators see all requests, assignment decisions,
  alerts, and audit records but cannot assign or reassign.
- **SC-004**: Every test request follows only the defined status progression; every transition has
  exactly one history record with the correct actor and timestamp; and its owning Customer can see
  the latest status after each change.
- **SC-005**: At least 9 out of 10 first-time Customer test participants can identify their
  request's current status and next expected step without staff assistance.
- **SC-006**: All development demonstrations use synthetic account, business, Technician, and
  request data; no real client data is used.
- **SC-007**: On the staging Supabase project in a Canadian region using the same plan tier planned
  for production, seed exactly 500 businesses, 5,000 users, and 50,000 service requests. Run 20
  concurrent virtual users for 15 minutes against request-list and status views; p95 response time
  MUST be under 500 ms and error rate MUST be under 1%. A local run is a smoke check only and is
  not evidence for this criterion.

## Assumptions

- Each Customer account belongs to one business, and each business has one user in this slice.
- The initial catalog is short and fixed for this slice. New Employee Setup costs $90 CAD; exact
  prices for other published services are set before they are offered.
- A preferred time is a request, not a confirmed appointment.
- Eligibility is a trusted binary decision for a service; new Technicians may be eligible only for
  low-risk work. Assignment ranking uses open-request count only, not skill, ratings, or AI.
- A business has a configured time zone used to interpret and display an optional preferred-time
  timestamp.
- SC-007's staging workload is the only capacity profile claimed by this slice. Capacity beyond
  that profile must be reassessed before growth.
- Local Technician eligibility is created only by the seed script. No real customers or client data
  may be used until third-party Technician verification is built in a later feature. Insurance
  requirements must also be resolved before real-client onboarding.
- Payments, real Technician verification, AI, ratings, advanced matching, and multi-user businesses
  are outside this feature's scope.