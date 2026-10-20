# Feature Specification: Customer Service Request Workflow

**Feature Branch**: `not created (no before_specify hook configured)`

**Created**: 2026-10-16

**Status**: Draft

**Input**: User description: A small business owner creates an account for their business, chooses a fixed-price service from a short CAD catalog, submits a short request describing the need, urgency, and preferred time without paying, and tracks its status. Plain automatically assigns each new request to an eligible Technician with the fewest open requests; an Administrator may override the assignment with an audited action. A Technician sees only requests assigned to them and updates progress through completion; Customers see only their own business's requests. A local/development-only seed script creates synthetic Technician profiles and marks them eligible. No real client data is used until third-party Technician verification is built in a later feature. Payments, real Technician verification, AI, customer reviews/ratings, skill-based, rating-based, and AI-assisted matching, and multiple users per business are out of scope.

## Clarifications

### Session 2026-10-16

- Q: What should “handle one million users” mean as a measurable Plain capacity target? → A: One million registered accounts total; peak concurrent usage is a separate target.

### Session 2026-10-17

- Q: How should the spec resolve manual Technician assignment, which conflicts with the constitution's software-run matching rule? → A: Revise the feature to use software-controlled assignment.
- Q: When several development-eligible Technicians can take a request, how should Plain choose one? → A: Assign to the eligible Technician with the fewest open requests; break ties by stable Technician ID. An Administrator may override an assignment through a reasoned, audited action.
- Q: Should this slice allow multiple business users or keep one Customer user per business? → A: Keep one Customer per business; Technicians and Administrators are global roles, not business memberships.
- Q: For a low-risk request, should Plain prefer a qualified newer Technician to build experience or the most experienced qualified Technician? → A: New Technicians are eligible only for low-risk work; among eligible Technicians the assignment rule uses the fewest open requests, not experience ranking.

### Session 2026-10-20

- Q: How should requests be assigned and can an Administrator override? → A: Plain assigns a new request to an eligible Technician with the fewest open requests; an Administrator may override with a required reason and audit record. Skill-based, rating-based, and AI-assisted matching are out of scope for this slice.
- Q: What urgency and preferred-time behavior applies? → A: Urgency is Low, Normal, or Urgent and is displayed and used for sorting only; preferred time is optional, not a booking, and uses a timestamp in the business's configured time zone.
- Q: How are synthetic Technicians and the first Administrator provisioned? → A: A local/development-only seed script creates synthetic Technician profiles and eligibility; it must refuse production targets. The first production Administrator is provisioned by a documented one-time owner-run procedure; Administrator self-signup is not allowed.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Customer submits a service request (Priority: P1)

A small business owner creates a Customer account for one business, reviews the short catalog and its
fixed CAD prices, chooses a service, and submits a concise request. The Customer can then find the
request and its current status.

**Why this priority**: Request submission is the first customer-facing value and creates the work
record needed by the Administrator and Technician journeys.

**Independent Test**: Using a new test Customer and synthetic business data, complete account
creation, choose a catalog service, submit the request without payment, and confirm it appears with
the `Submitted` status.

**Acceptance Scenarios**:

1. **Given** an owner without a Customer account, **When** they create an account for their
   business, **Then** one Customer account is associated with that business.
2. **Given** the service catalog, **When** the Customer reviews it, **Then** each available service
   shows a fixed price in CAD before selection.
3. **Given** a selected service and the request form, **When** the Customer submits the need,
   urgency, and preferred time (or indicates no time preference), **Then** a request is created with
   status `Submitted` and no payment is collected.
4. **Given** the Customer has submitted a request, **When** they open their requests, **Then** they
   can see that request and its current status.

---

### User Story 2 - Plain assigns a request (Priority: P2)

Plain automatically assigns each submitted request to an eligible Technician. An Administrator can
review the complete request queue and see the assignment, but does not choose or override the
Technician in this slice.

**Why this priority**: Automatic assignment makes submitted work actionable without creating
recurring manual matching work, as required by the constitution.

**Independent Test**: With synthetic requests and development-only test Technicians at different
experience levels, verify that Plain assigns each eligible request according to its risk and
experience rules, and that the Administrator can see the request and assignment.

**Acceptance Scenarios**:

1. **Given** requests submitted by multiple test businesses, **When** an Administrator opens the
   request queue, **Then** all of those requests are visible to that Administrator.
2. **Given** a `Submitted` request and eligible Technicians, **When** Plain evaluates the request,
  **Then** it assigns the eligible Technician with the fewest open requests, records the assignee,
  and changes the status to `Assigned`.
3. **Given** an assigned request and an Administrator with a reason, **When** the Administrator
  overrides the assignment to another eligible Technician, **Then** the new assignment and
  override reason are recorded in the audit trail and the request remains `Assigned`.
4. **Given** a local/development environment, **When** the documented seed script runs, **Then** it
  creates synthetic Technician profiles and marks them eligible; when pointed at a production
  target, the script refuses to run.
5. **Given** no Technician is eligible for a request, **When** Plain evaluates it, **Then** it
  remains `Submitted` until an eligible Technician exists; an Administrator cannot override
  eligibility.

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

- If a request has no Technician assigned, it remains `Submitted` and is visible to the
  Administrator, but not to any Technician.
- If required request details are missing, the Customer is told what is missing and the request is
  not submitted.
- If the Customer has no preferred time, they can indicate no preference; the request does not
  imply that an appointment has been confirmed.
- If no Technician is eligible for a service, the request remains `Submitted`; an Administrator
  may view the unmatched request but cannot override eligibility.
- If an Administrator overrides an assignment without a non-empty reason, the operation is
  rejected and neither assignment nor audit history changes.
- If a system assignment is retried, the request receives at most one active assignment and its
  status history does not contain duplicate transitions.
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
- **FR-003**: The system MUST present a short catalog of fixed-scope, fixed-price services,
  including New Employee Setup, Account and Password Recovery, and Network Check. New Employee
  Setup is priced at $90 CAD; every other published service MUST have its fixed CAD price set before
  it is offered.
- **FR-004**: The system MUST show the selected service's fixed price in CAD before request
  submission.
- **FR-005**: The system MUST let a Customer submit one request for a selected service with a short
  description of what is needed, urgency (`Low`, `Normal`, or `Urgent`), and an optional preferred
  time stored as a timestamp using the business's configured time zone. Urgency is displayed and
  used for sorting only; it MUST NOT create timers, deadlines, or service-level agreements. A
  preferred time is not a booking.
- **FR-006**: The system MUST create each submitted request with the status `Submitted` and MUST
  NOT collect payment or card details in this feature.
- **FR-007**: A request MUST use only these statuses: `Submitted`, `Assigned`, `In progress`, and
  `Completed`. The supported progression is `Submitted` to `Assigned` to `In progress` to
  `Completed`.
- **FR-008**: A Customer MUST be able to view only requests belonging to their own business,
  including each request's current status.
- **FR-009**: The system MUST automatically assign each new `Submitted` request to an eligible
  Technician with the fewest open requests. Ties MUST be resolved by stable Technician ID. An
  Administrator MAY override an assignment only to another eligible Technician, MUST provide a
  non-empty reason, and MUST create an audit record containing the actor, previous and new
  Technician, reason, and timestamp. An Administrator MUST NOT override eligibility. If no
  Technician is eligible, the request MUST remain `Submitted`. Skill-based, rating-based, and
  AI-assisted matching are out of scope for this slice.
- **FR-010**: The system MUST record the initial assignment time and that the assignment was made by
  the matching system. Administrator overrides MUST be separately recorded with actor, reason,
  previous and new assignee, and time.
- **FR-011**: A local/development-only seed script MUST create synthetic Technician profiles and
  mark them eligible for test work. The script MUST refuse to run against production. This is not
  a product feature, MUST NOT create a production verification result, and MUST NOT replace
  third-party Technician screening.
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
  matching, or multiple users per business in this feature.
- **FR-017**: Every request status change MUST append an immutable history record containing the
  previous status, new status, actor (user or system), and timestamp. The history MUST NOT contain
  sensitive client details.

### Key Entities *(include if feature involves data)*

- **Customer account**: The account of one business owner, associated with exactly one business.
- **Business**: The clinic, law firm, tax clinic, or other small office whose requests are created
  by its Customer account.
- **Service offering**: A catalog item with a name, fixed scope, and fixed CAD price.
- **Service request**: A Customer's selected service, description, urgency, preferred time,
  submission status, and current assignment.
- **Technician**: A service provider who can view and progress only requests assigned to them; test
  Technicians in this feature use synthetic, development-only verification state.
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
  requests and zero unassigned requests; Administrators see all test requests.
- **SC-004**: Every test request follows only the defined status progression; every transition has
  exactly one history record with the correct actor and timestamp; and its owning Customer can see
  the latest status after each change.
- **SC-005**: At least 9 out of 10 first-time Customer test participants can identify their
  request's current status and next expected step without staff assistance.
- **SC-006**: All development demonstrations use synthetic account, business, Technician, and
  request data; no real client data is used.
- **SC-007**: With exactly 500 businesses, 5,000 users, and 50,000 service requests seeded in the
  target environment, and 20 concurrent users, request-list and status-view data requests MUST
  complete in under 500 ms at the 95th percentile during the measured run.

## Assumptions

- Each Customer account belongs to one business, and each business has one user in this slice.
- The initial catalog is short and fixed for this slice. New Employee Setup costs $90 CAD; exact
  prices for other published services are set before they are offered.
- A preferred time is a request, not a confirmed appointment.
- Eligibility is a trusted binary decision for a service; new Technicians may be eligible only for
  low-risk work. Assignment ranking uses open-request count only, not skill, ratings, or AI.
- A business has a configured time zone used to interpret and display an optional preferred-time
  timestamp.
- The performance criterion is SC-007's seeded workload and concurrency profile; an account count
  alone is not a capacity claim.
- Local Technician eligibility is created only by the seed script. No real customers or client data
  may be used until third-party Technician verification is built in a later feature. Insurance
  requirements must also be resolved before real-client onboarding.
- Payments, real Technician verification, AI, ratings, advanced matching, and multi-user businesses
  are outside this feature's scope.