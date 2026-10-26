# Role Workflow Contract

**Feature**: [spec.md](../spec.md)
**Data and access rules**: [data-model.md](../data-model.md)

This is a user-facing workflow contract, not an API or database implementation. Route guards control
navigation only. The database remains the authorization boundary for every request and mutation.

## Shared Authentication and Navigation

| Route | Role | Contract |
|---|---|---|
| `/sign-up` | Signed out | Create one Customer account and one business. Do not accept a role or business owner ID from the browser. |
| `/sign-in` | Signed out | Sign in with email/password or Google through Supabase Auth. |
| `/auth/callback` | Signed out / authenticating | Complete the supported sign-in redirect and load the authenticated profile. |

After sign-in, route users to the home screen associated with their database-backed role. Auth state
flows through `AuthContext`. A missing or invalid profile fails closed and shows a safe account
state; it must not grant access based on URL, client storage, or editable Auth metadata.

## Customer Routes

| Route | Screen contract |
|---|---|
| `/customer/business` | Show the signed-in Customer's own business details only. No team-member management in this feature. |
| `/customer/services` | Show active fixed-scope services, description, fixed CAD price, and the service's required risk-neutral customer-facing details. Do not expose Technician matching internals. |
| `/customer/requests/new` | Collect service, short need description, urgency, and preferred local time or no preference. Warn against passwords, credentials, and sensitive client information. Show fixed CAD price and no payment step. |
| `/customer/requests` | List only the Customer's business requests with status and created time. Paginate results. |
| `/customer/requests/:requestId` | Show one owned request's non-sensitive details and status history. A request outside the Customer's business is indistinguishable from an unavailable request. |

Successful submission confirms that the request was received and explains that the preferred time
is a request, not a confirmed appointment. Automatic matching then sets the current status to
`Assigned` or `Awaiting assignment`; the Customer can track that status from the request list. This
feature does not promise a particular Technician to the Customer.

## Technician Routes

| Route | Screen contract |
|---|---|
| `/technician/requests` | List only currently assigned requests, with status, business/service summary, and pagination. Show loading, empty, and error states. |
| `/technician/requests/:requestId` | Show the assigned request's minimum necessary service and business context, its status history, and only the valid next action: start work from `Assigned`, or mark complete from `In progress`. An unavailable or unassigned request is shown as unavailable. |

An assigned Technician can move `Assigned` to `In progress`, then `In progress` to `Completed`.
Other status actions are absent or disabled in the UI and rejected by the database operation. A
Technician cannot access a request by guessing its ID. No standing credentials or client-system
access are created by this feature.

## Administrator Routes

| Route | Screen contract |
|---|---|
| `/admin/requests` | Paginated, audited operational view of all requests, status, service, business summary, matching result, and current assignment. Show `Awaiting assignment` requests and aged alerts distinctly. Do not provide an assign or override control. |
| `/admin/requests/:requestId` | Show the operational request and its status/assignment history through the audited read path. Sensitive details are minimized. |
| `/admin/technicians` | Local/test-only setup for synthetic Technician accounts and development eligibility. The route is unavailable in other environments, cannot perform background checks, and cannot create a real-work verification result. |

Administrator routes require the protected `Administrator` role, but their guards do not grant data
access. Database operations verify the role, restrict returned data, and log privileged reads and
operations. There is no manual assignment control in this feature.

## Request Status Contract

| From | Allowed action | Actor | To |
|---|---|---|---|
| Not yet created | Submit a valid request | Customer | `Submitted` |
| `Submitted` | System finds an eligible Technician | Matching operation | `Assigned` |
| `Submitted` | No eligible Technician | Matching operation | `Awaiting assignment` |
| `Assigned` | Start work | Currently assigned Technician | `In progress` |
| `In progress` | Complete work | Currently assigned Technician | `Completed` |

Every successful transition appends one status-history record with previous status, new status,
actor type and ID when applicable, and timestamp. A rejected action changes neither request nor
history. Repeated matching or transition requests do not create duplicate assignments or events.
Customers see the status timeline with the actor category and timestamp, not actor account IDs or
other sensitive history fields.

## Shared Interaction and Privacy Expectations

- Every form has labels, keyboard access, visible focus, and clear inline validation.
- Loading, empty, failure, and unavailable-request states are explicit and do not disclose another
  business's data.
- Prices are always labeled CAD. Preferred times are shown in the business's timezone.
- No screen or network operation asks a user to enter raw credentials, payment-card data, or
  screening reports.
- Direct URL access and direct Data API calls are tested independently of these route contracts.