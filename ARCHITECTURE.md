# RSVP platform implementation plan

## Application architecture

A Next.js App Router modular monolith runs on Vercel with one Neon PostgreSQL database. Server Components render tenant pages and the guest portal. Server Actions handle first-party form mutations and Route Handlers serve Better Auth, CSV downloads and capability-link exchange. Feature services own business rules and Drizzle repositories own persistence. Zod validates input at each server boundary.

Better Auth owns credentials, sessions, account verification and organisation membership. A transactional PostgreSQL event lock serialises capacity-affecting writes within each event. The application stores only token digests for guest links. A successful link exchange redirects to a token-free page and sets an event-specific HttpOnly cookie.

## Entity relationships

```mermaid
erDiagram
  USER ||--o{ SESSION : has
  USER ||--o{ ACCOUNT : has
  USER ||--o{ MEMBER : joins
  ORGANIZATION ||--o{ MEMBER : contains
  ORGANIZATION ||--o{ INVITATION : issues
  ORGANIZATION ||--o| ORGANIZATION_SETTINGS : configures
  ORGANIZATION ||--o{ EVENT : owns
  ORGANIZATION ||--o{ ACTIVITY_LOG : records
  MEMBER ||--o{ EVENT_MEMBER : assigned
  EVENT ||--o{ EVENT_MEMBER : has
  EVENT ||--o{ GUEST : invites
  EVENT ||--o{ DINNER_TABLE : contains
  EVENT ||--o{ ACTIVITY_LOG : records
  GUEST ||--o| RSVP_RESPONSE : submits
  DINNER_TABLE o|--o{ RSVP_RESPONSE : seats
  USER ||--o| PLATFORM_ADMIN : elevated
```

Verification and rate-limit records are independent infrastructure tables.

## Tenant isolation

Each protected operation resolves the organisation slug to a fresh membership for the authenticated user and checks suspension. Event managers additionally require an assignment and the relevant event permission. Every event-owned read and write carries the organisation ID and event ID. Composite foreign keys enforce organisation and event consistency for assignments, guests, tables and responses. Organisation switching changes the route selection. The active organisation session field is a convenience, while the membership query determines access. Platform operators have an independent grant and see aggregate statistics and user metadata.

Public event lookups require matching organisation and event slugs and a public event state. Invitation access additionally requires a matching, unexpired and unrevoked capability. A reservation transaction rechecks the capability, event state, deadline, event capacity and table availability under the event lock.

## Folder structure

| Path | Responsibility |
| --- | --- |
| `src/app` | App Router pages, layouts, actions and route handlers |
| `src/components` | Shared UI, navigation and form primitives |
| `src/features` | Tenant access, event, guest, RSVP, seat, report and platform services |
| `src/db` | Drizzle schema and database initialization |
| `src/lib` | Better Auth, email, shared validation and formatting |
| `drizzle` | Versioned PostgreSQL migrations |
| `scripts` | Development seed and test infrastructure |
| `tests` | Unit, integration and browser coverage |

## Route structure

| Area | Routes |
| --- | --- |
| Marketing | `/` |
| Accounts | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/accept-invitation` |
| Guest RSVP | `/rsvp/[orgSlug]/[eventSlug]`, `/rsvp/[orgSlug]/[eventSlug]/[token]` |
| Workspaces | `/onboarding`, `/dashboard`, `/dashboard/[orgSlug]`, `/dashboard/[orgSlug]/members`, `/dashboard/[orgSlug]/settings` |
| Events | `/dashboard/[orgSlug]/events`, `/new`, `/[eventId]`, and event `/guests`, `/tables`, `/reports`, `/settings` and `/preview` |
| Platform | `/admin`, `/admin/organizations`, `/admin/users` |
| Downloads | Event `/exports/[report]` and a CSV guest import template |
| Authentication API | `/api/auth/[...all]` |

## Permissions

| Capability | Platform super admin | Owner | Admin | Event manager | Guest |
| --- | --- | --- | --- | --- | --- |
| View platform users and operating statistics, suspend organisations | Yes | — | — | — | — |
| Edit branding and transfer ownership | — | Yes | — | — | — |
| Manage team members | — | Yes | Event managers | — | — |
| Create events and manage event assignments | — | Yes | Yes | — | — |
| Edit events, guests, seating and export reports | — | All | All | Assigned, by permission | — |
| View and respond to personal invitation | Capability | Capability | Capability | Capability | Capability |

## Workflows

An owner registers, verifies their email, creates and brands their workspace, and creates their first draft event. A team invitee registers or logs in against the invited address and accepts the emailed link. The organisation switcher lists current memberships. An authorised administrator publishes an event, adds or imports guests, issues individual invitation links and configures tables. Staff can review current attendance and occupancy, move guests, print seating or export reports.

A guest opens a secure invitation, reviews the event and their own details, and confirms or declines. When seating is enabled they can select an available table. The confirmation page shows their response and table and allows edits or cancellation before the deadline.

## Milestones and acceptance checks

1. Scaffold the app, database, migrations and Better Auth. Check build, migrations and the account lifecycle.
2. Add onboarding, workspace switching, role enforcement and invitations. Check membership isolation and invitation acceptance.
3. Add dashboard data and event lifecycle. Check creation, publication and event assignments.
4. Add guest tools and secure invitation links. Check CSV parsing, paging and revocation.
5. Add public event and individual RSVP flows. Check capability validation, deadlines and cancellation.
6. Add tables and transactional reservations. Check concurrent last-seat claims and atomic moves.
7. Add and verify tenant reports, CSV, printable seating and platform administration.
8. Run automated suites and production build, and document Neon, email and Vercel setup.
