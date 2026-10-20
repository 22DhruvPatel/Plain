# Feature Specification: Customer Service Request Workflow

**Feature Branch**: `not created (no before_specify hook configured)`

**Created**: 2026-10-16

**Status**: Draft

**Input**: User description: A small business owner creates an account for their business, chooses a fixed-price service from a short CAD catalog, submits a short request describing the need, urgency, and preferred time without paying, and tracks its status. An Administrator sees all requests while Plain automatically assigns each eligible request to a Technician. A Technician sees only requests assigned to them and updates progress through completion; Customers see only their own business's requests. In development only, Administrators create synthetic Technician accounts and mark them development-verified. No real client data is used until third-party Technician verification is built in a later feature. Payments, real Technician verification, AI, customer reviews/ratings, and multiple users per business are out of scope.

## Clarifications

### Session 2026-10-16

- Q: What should “handle one million users” mean as a measurable Plain capacity target? → A: One million registered accounts total; peak concurrent usage is a separate target.

### Session 2026-10-17

- Q: How should the spec resolve manual Technician assignment, which conflicts with the constitution's software-run matching rule? → A: Revise the feature to use software-controlled assignment.
- Q: When several development-verified Technicians can take a request, how should Plain choose one? → A: Match request risk to Technician experience first; in suitable low-risk work prefer eligible Technicians with fewer completed requests; customer reviews may rank equivalent candidates in a future feature, then use fewest non-completed requests and least-recent assignment as tie-breakers.
- Q: Should this slice allow multiple business users or keep one Customer user per business? → A: Keep one Customer per business; Technicians and Administrators are global roles, not business memberships.
- Q: For a low-risk request, should Plain prefer a qualified newer Technician to build experience or the most experienced qualified Technician? → A: Prefer a qualified newer Technician with fewer completed requests, while matching job risk to the Technician's experience tier.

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
2. **Given** a `Submitted` request and eligible development-only test Technicians, **When** Plain
  evaluates the request, **Then** it assigns a Technician according to the risk and experience
  rules, records the assignee, and changes the status to `Assigned`.
3. **Given** an Administrator creates a Technician account and marks it verified by hand,
   **Then** this is available only for synthetic data in a non-production development environment
   and does not represent or replace third-party screening.
4. **Given** no Technician is eligible for a request's risk tier, **When** Plain evaluates it,
  **Then** it remains `Submitted` and no Administrator can manually override the match.

---

### User Story 3 - Technician progresses work and Customer tracks it (Priority: P3)

An assigned Technician reviews their requests, updates a request to `In progress`, and marks it
`Completed`. The Customer can see the resulting status changes.

**Why this priority**: This completes the first end-to-end service workflow and gives both sides a
useful request record without introducing payment or automated matching.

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
- If no Technician meets the service's risk-tier requirements, the request remains `Submitted`,
  and the Administrator can see that no eligible match exists without manually assigning it.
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
  description of what is needed, an urgency selection, and a preferred time or no-preference
  selection.
- **FR-006**: The system MUST create each submitted request with the status `Submitted` and MUST
  NOT collect payment or card details in this feature.
- **FR-007**: A request MUST use only these statuses: `Submitted`, `Assigned`, `In progress`, and
  `Completed`. The supported progression is `Submitted` to `Assigned` to `In progress` to
  `Completed`.
- **FR-008**: A Customer MUST be able to view only requests belonging to their own business,
  including each request's current status.
- **FR-009**: The system MUST automatically assign each `Submitted` request to an eligible
  Technician using the service's predefined risk tier and the Technician's experience tier. Among
  eligible Technicians who meet the risk tier, it MUST prefer those with fewer completed requests
  so newer Technicians can build experience on suitable work. Customer reviews are out of scope for
  this feature and may rank candidates with equivalent risk and experience fit in a future
  feature. With reviews unavailable, ties MUST be resolved by fewest non-completed requests, then
  least-recent assignment. If no Technician is eligible, the request MUST remain `Submitted` and
  an Administrator MUST NOT override the match.
- **FR-010**: The system MUST record the assignment time and that the assignment was made by the
  matching system.
- **FR-011**: In a non-production development environment only, an Administrator MUST be able to
  create synthetic Technician accounts and manually mark them as development-verified. This flag
  MUST NOT be represented as a real screening result or authorize real-client work.
- **FR-012**: A Technician MUST be able to view only requests assigned to them and update an
  assigned request from `Assigned` to `In progress`, then to `Completed`.
- **FR-013**: The owning Customer MUST be able to see request status after each status change.
- **FR-014**: The request form MUST warn Customers not to submit passwords, credentials, or
  sensitive personal client information.
- **FR-015**: All data used to develop and demonstrate this feature MUST be synthetic. Real-client
  onboarding and real client data remain blocked until a later feature provides independent
  third-party Technician verification and applicable onboarding prerequisites are resolved.
- **FR-016**: The system MUST NOT include payment collection, real Technician
  verification, AI features, customer reviews/ratings, or multiple users per business in this
  feature.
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
- **SC-007**: At one million registered accounts, Customers, Technicians, and Administrators can
  complete their defined request workflows while role-based request visibility remains intact.

## Assumptions

- Each Customer account belongs to one business, and each business has one user in this slice.
- The initial catalog is short and fixed for this slice. New Employee Setup costs $90 CAD; exact
  prices for other published services are set before they are offered.
- A preferred time is a request, not a confirmed appointment.
- The initial catalog assigns each service a predefined risk tier; the plan must document how each
  service's tier qualifies a Technician's experience level.
- Customer reviews/ratings do not exist in this feature. Future matching may use reviews among
  candidates with equivalent risk and experience fit.
- The scale target means one million registered accounts total, not one million simultaneous
  users. Peak concurrent usage targets are separate and will be defined during planning.
- Hand-marking a Technician as verified is a development-only test convenience, not a background
  check. No real customers or client data may be used until third-party Technician verification is
  built in a later feature. Insurance requirements must also be resolved before real-client
  onboarding.
- Payments, automated matching, independent Technician verification, AI, ratings, and multi-user
  businesses are outside this feature's scope.