# Data Model and Security Design

**Feature**: [spec.md](spec.md)
**Plan**: [plan.md](plan.md)

## Access Policy Principles

These are the intended row-level policies for every exposed table, expressed in plain language
before any migration SQL. No SQL policy definitions are included in this design document.

- `anon` receives no access to application tables.
- A signed-in user's identity is `auth.uid()`. The authoritative role is read from a protected
  profile linked to the canonical `roles.role_name` row; it is never accepted from a browser field
  or user-editable Auth metadata.
- Every table below has RLS enabled. Grants are independently revoked and restored only for the
  operations that are needed. RLS policies alone do not remove table grants.
- Role, business association, Technician eligibility, assignment, request status, and audit fields
  cannot be directly changed through the browser. Narrow database operations check the caller and
  perform these changes atomically.
- Administrator access is role-checked and logged. The Administrator can review all operational
  requests but cannot manually select or override a match in this feature.
- No policy or function exposes raw screening reports, credentials, card information, or unnecessary
  client-sensitive text. All test records are synthetic.

## Table-by-Table RLS Policies

| Table | Read policy | Insert policy | Update policy | Delete policy |
|---|---|---|---|---|
| `roles` | Any authenticated user may read the canonical role names. Signed-out users cannot read them. | No application role may insert. | No application role may update. | No application role may delete. Role definitions are managed only through versioned migrations. |
| `businesses` | A Customer may read only the business linked to their own protected profile. A Technician may read only the minimum business record needed for a request assigned to them. An Administrator may read business records needed to review all requests. | No direct client insert. Customer signup uses a trusted operation that creates the business and its Customer profile together, using `auth.uid()` rather than a caller-supplied owner or role. | No direct client update in this slice. | No application role may delete. |
| `user_profiles` | A Customer or Technician may read their own profile. An Administrator may read the minimum profiles needed for request operations and development-only Technician setup. Other users' profiles are not visible to Customers or Technicians. | No direct client insert. Signup and development-only Technician provisioning use separate trusted operations. | A user may update only explicitly granted non-security display fields on their own profile. No user, including an Administrator, may directly change `role_name`, `business_id`, experience tier, development verification, or account identity. | No application role may delete. |
| `service_catalog` | Any authenticated role may read active service offerings and their fixed CAD price and risk tier. | No application role may insert; offerings are added through a versioned migration. | No application role may update or change prices; catalog changes use a versioned migration. | No application role may delete. |
| `service_requests` | A Customer may read requests for their own business. A Technician may read only requests whose current assignment is to that Technician. An Administrator may review all requests through a role-checked, audited read operation. Other rows are invisible even when requested by ID. | No direct table insert. A trusted create-request operation derives the Customer and business from the authenticated profile, validates an active service, creates the `Submitted` request and history, and invokes matching. | No direct client update. A Technician may request only the next permitted status transition through a trusted operation that verifies current assignment. Customers cannot change ownership, status, or assignment. Administrators cannot alter requests or override matches. | No application role may delete. |
| `request_assignments` | A Technician may read only their own assignment records. An Administrator may inspect assignments through an audited operation. Customers do not receive Technician identity from this table in this slice. | Only the matching operation may create an assignment after checking risk eligibility and development-only eligibility. | No application role may update assignment history. | No application role may delete assignment history. |
| `request_status_history` | A Customer may read history for requests in their own business. A Technician may read history only for requests currently assigned to them. An Administrator may inspect history through an audited operation. | Only the trusted request/status operations may append history. | No application role may update history. | No application role may delete history. |
| `admin_audit_events` | Only an Administrator may read the audit trail. | Only trusted operations may append events, including privileged Administrator reads and development-only Technician provisioning. | No application role may update events. | No application role may delete events. |

`service_requests` and `request_status_history` policies must avoid accidentally granting access
through a join or view. Do not create views over protected tables unless the view is explicitly
configured to obey the caller's RLS policies. Add indexes for every identity, business, assignment,
and request field used by an RLS predicate or ordered request list, and verify them with query
plans rather than disabling RLS.

## Identity, Role, and Ownership Rules

- Supabase Auth owns sign-in identity. A profile's primary identity equals the authenticated user
  ID, so policies compare database ownership with `auth.uid()`.
- `user_profiles.role_name` references the existing `roles.role_name` value exactly. The required
  values are `Customer`, `Technician`, and `Administrator`. This repository has no schema to inspect;
  implementation must verify the existing database before creating or changing role data.
- `user_profiles.business_id` is populated only for a Customer and is unique, enforcing at most one
  Customer user per business. Technicians and Administrators are global roles and have no business
  membership in this slice.
- Customer signup accepts business details, not a role or owner ID. A trusted database operation
  checks the caller has no profile, creates the business, sets the profile to `Customer`, and links
  both records atomically.
- User-editable Auth metadata is never an authorization source. Direct grants do not allow the
  browser to update protected profile fields; RLS also restricts profile rows to the correct user.
- The development-only Technician provisioning operation is unavailable outside local/test
  environments, accepts synthetic accounts only, and cannot be used to assign real work. It sets
  the development eligibility flag from trusted server/database context, never a browser-supplied
  `verified` value. Real Technician jobs remain blocked pending the later third-party verification
  feature and onboarding requirements.
- The first Administrator must be provisioned through a documented trusted local seed/bootstrap
  path. Never put a default Administrator password or service key in source control.

## Entities and Attributes

| Entity / table | Key attributes | Relationships and validation |
|---|---|---|
| **Role** / `roles` | Canonical `role_name` | Exactly the three constitution role names. Read-only to application users; do not create duplicate role vocabularies. |
| **Business** / `businesses` | ID, name, business type, created time | One Customer profile owns one business. Business types are limited to the target small-office categories; no sensitive client records are stored here. |
| **User profile** / `user_profiles` | Auth user ID, `role_name`, optional `business_id`, display fields, experience tier, development-only eligibility flag, created time | Role references `roles.role_name`. Customer must have one unique business; Technician and Administrator have none. Email and credentials remain in Auth, not copied to public profile fields. |
| **Service offering** / `service_catalog` | ID, name, short description, fixed price in CAD cents, required risk tier, active flag | Customer requests reference one active service. New Employee Setup is `$9,000` cents. Exact prices for Account and Password Recovery and Network Check must be set before publication. |
| **Service request** / `service_requests` | ID, business ID, Customer ID, service ID, need summary, urgency, optional preferred local time and timezone, status, matching result, current Technician ID, created/updated times | Belongs to one business and Customer; references one service. Summary is short and warns against credentials or sensitive client data. Current assignee is empty until an eligible match is made. |
| **Assignment** / `request_assignments` | ID, request ID, Technician ID, assigned time, matching reason/tier snapshot, active/end state | Append-only matching history. At most one current assignment per request. Records the system as assigning actor; no Administrator selection. |
| **Request status history** / `request_status_history` | ID, request ID, previous status, new status, actor type, optional actor user ID, timestamp | Append-only audit trail. The actor is a user for Technician transitions and `system` for automatic submission/assignment transitions. No request body or sensitive information is copied into the history. |
| **Administrator audit event** / `admin_audit_events` | ID, Administrator ID, action, target type/ID, timestamp, safe metadata | Append-only record of privileged reads and operations. Metadata excludes request text, credentials, screening reports, and other sensitive client content. |

Store monetary values as integer CAD cents and display them as CAD. Store a preferred local time with
an explicit timezone so Canadian time zones are not silently conflated. Do not store payment data,
verification reports, raw credentials, or real client data in this slice.

## Status Lifecycle and Trusted Operations

| Current state | Action | Actor | Result |
|---|---|---|---|
| New request | Create request | Customer via trusted create operation | Insert as `Submitted`; append initial history; attempt matching. |
| `Submitted` | Eligible Technician found | Matching operation only | Record assignment, set current Technician, change to `Assigned`, append system history. |
| `Submitted` | No eligible Technician | Matching operation only | Keep status `Submitted`, set matching result to no eligible Technician, and show that condition to the Administrator. |
| `Assigned` | Start work | Currently assigned Technician only | Change to `In progress`; append history with authenticated actor and time. |
| `In progress` | Complete work | Currently assigned Technician only | Change to `Completed`; append history with authenticated actor and time. |

No other status transitions are allowed. Status, assignment, and history changes occur atomically.
Retries are idempotent: they must not create duplicate active assignments or duplicate history
transitions. Assignment and status history are append-only. A request with no eligible Technician
stays `Submitted`; an Administrator can see that it is unmatched but cannot force an assignment.

Trusted database operations are narrow and role-checked. Any elevated function must pin its search
path, qualify referenced objects, revoke execution from `PUBLIC` and `anon`, and validate
`auth.uid()` and the relevant role/ownership/assignment itself. Keep service-role credentials out
of the browser and avoid a broad service-role application API.

## Matching Eligibility

- Each service has a minimum risk/experience tier; each Technician has an experience tier.
- Only a development-eligible synthetic Technician may receive synthetic local/test requests in
  this slice. This flag is not third-party verification and cannot authorize real-client work.
- A Technician must meet the service's minimum tier. Among equally suitable candidates, prefer
  fewer completed requests; then fewer non-completed requests; then the longest time since the last
  assignment; use a stable ID as a final deterministic tie-break.
- Customer reviews and ratings are not collected or used in this slice. A future specification may
  add them among candidates with equivalent risk/experience fit.
- No eligible match leaves the request `Submitted`; no human override is part of this feature.

## Testable Security Invariants

- Business A's Customer cannot read, update, delete, infer by ID, or create a request for Business
  B. A denied update leaves Business B's row unchanged.
- A Technician can read only currently assigned requests; changing request IDs, business IDs,
  role fields, or assignee fields in browser payloads grants no additional access.
- A Customer cannot change `role_name`, `business_id`, request status, assignment, or history.
- An Administrator can review all requests but cannot choose a Technician or directly edit protected
  rows. Development-only Technician setup is denied outside local/test and creates audit events.
- No user can mutate or delete assignments, status history, or Administrator audit events.
- The anonymous role has no access. Direct table/API access is tested independently of route guards.
- Each table has a separate pgTAP suite for required allowed and denied operations. Test direct
  Data API reads and writes, not only function or screen behavior.