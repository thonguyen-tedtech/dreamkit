# Feature Specification: Guest Order Checkout & Order Metadata

**Feature Branch**: `007-order-guest-checkout`

**Created**: 2026-07-10

**Status**: Draft

**Input**: User description: "Add hash (UUID), discount, note, name, phone, and email fields to the Order schema, and change userId to optional (required: false) so orders can be placed without an authenticated user account."

**Amendment** (2026-07-10, `/speckit-tasks` scoping): "For guest, create order and track order using order hash. For member, create and track order using API get list order and get order detail. For admin, update status order and delete order." This introduces a role-based access model for order endpoints (previously all public/unrestricted) — see User Stories 3–5 and FR-011–FR-017 below.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Guest places an order without an account (Priority: P1)

A shopper who has not registered or logged in wants to buy products. They provide their name, phone number, and email address at checkout instead of an account, and the order is created and processed normally.

**Why this priority**: This is the core capability requested — without it, no other part of the feature (contact fields, discount, note, tracking hash) has a reason to exist. It directly removes a barrier to purchase (mandatory account creation) that reduces checkout completion.

**Independent Test**: Submit an order with no authenticated session and with guest contact details (name, phone, email) populated; the order is created successfully and is retrievable afterward like any other order.

**Acceptance Scenarios**:

1. **Given** a shopper is not logged in, **When** they submit an order with valid guest name, phone, and email and at least one line item, **Then** the order is created successfully with no linked user account.
2. **Given** a shopper is logged in, **When** they submit an order (with or without a `userId` in the request body), **Then** the order is created and linked to their authenticated account — the account is always derived from their login session, never from a client-supplied `userId` (see FR-011).
3. **Given** an order was created as a guest order, **When** the guest retrieves that order via the tracking-hash lookup (Story 3), **Then** the guest's name, phone, and email are visible on the order.

---

### User Story 2 - Order carries a unique tracking reference (Priority: P1)

Every order — guest or account-linked — is stamped with a unique, system-generated reference (`hash`) at creation time, so it can be referenced unambiguously in confirmations, support conversations, and follow-up lookups without exposing or depending on the internal database id.

**Why this priority**: Directly enables guest order lookup (Story 1's guests have no account/order-history page to find their order again) and gives support/staff a stable external reference. Elevated to P1 alongside Story 1 — a guest checkout is not usable end-to-end until the guest can also look their order back up (Story 3 depends on this).

**Independent Test**: Create two orders and confirm each has a distinct, non-empty `hash` value generated automatically without the caller supplying one.

**Acceptance Scenarios**:

1. **Given** a new order is created (guest or account-linked), **When** the order is saved, **Then** it has a system-generated unique reference value that the caller did not and cannot supply directly.
2. **Given** two orders are created in immediate succession, **When** their reference values are compared, **Then** they are different.

---

### User Story 3 - Guest tracks an order by its hash (Priority: P1)

A guest who placed an order with no account wants to check on it later. They have no order-history page and no id they can look up — only the tracking reference they received when they checked out. They enter that reference and see the order's current status and details.

**Why this priority**: Completes the guest journey started in Story 1 — checkout without an account is only viable if the guest has some way to follow up afterward. Depends on Story 2 (the reference must exist) but is independently testable once it does.

**Independent Test**: Create a guest order, note its `hash`, call the tracking lookup with that value, and confirm the same order's details come back — with no authentication required.

**Acceptance Scenarios**:

1. **Given** a guest order exists with a known `hash`, **When** anyone (no login required) looks it up by that `hash`, **Then** the full order details are returned.
2. **Given** no order has the supplied `hash`, **When** it is looked up, **Then** a not-found response is returned.
3. **Given** an account-linked order also has a `hash` (every order does), **When** it is looked up by that `hash`, **Then** it is returned the same way — the tracking lookup is not guest-exclusive, it is just the only lookup mechanism guests have.

---

### User Story 4 - Member creates orders and views their own order history (Priority: P2)

A logged-in shopper places an order under their account, then later wants to see the list of orders they've placed and drill into one for details — without seeing anyone else's orders.

**Why this priority**: Extends the existing account-linked checkout (already possible before this feature) with self-service order history, and closes a gap where any caller could currently view any order by id. Depends on Stories 1–2 for the underlying order/tracking model but not on Story 3.

**Independent Test**: Log in as a member, create an order, call the order list and order detail endpoints with that member's session, and confirm only that member's own orders are visible; log in as a second member and confirm they cannot see the first member's order via either endpoint.

**Acceptance Scenarios**:

1. **Given** a member is logged in, **When** they call the order list endpoint, **Then** they receive only orders linked to their own account.
2. **Given** a member is logged in, **When** they request the detail of an order linked to their own account, **Then** the full order is returned.
3. **Given** a member is logged in, **When** they request the detail of an order linked to a *different* account, **Then** the system responds as if that order does not exist (no confirmation that it exists under someone else).
4. **Given** no one is logged in, **When** the order list or detail endpoint is called, **Then** the request is rejected as unauthenticated.

---

### User Story 5 - Admin manages order status and deletion (Priority: P2)

Store staff need to progress an order through its lifecycle (e.g., confirmed → shipped → delivered) and remove orders when necessary (e.g., test data, fraud, customer request) — actions that should not be available to shoppers, guest or member.

**Why this priority**: Protects order integrity once orders exist — without this, any caller (including guests) could currently change an order's status or delete it outright. Depends on orders existing (Stories 1–2) but is otherwise independent of guest tracking (Story 3) and member history (Story 4).

**Independent Test**: As an admin, update an order's status and confirm it persists; as a non-admin (member or guest/unauthenticated), attempt the same update and confirm it is rejected.

**Acceptance Scenarios**:

1. **Given** an admin is logged in, **When** they update an order's status, **Then** the change is saved and reflected on subsequent reads.
2. **Given** an admin is logged in, **When** they delete an order, **Then** it is removed and subsequent lookups (by id or by hash) report it as not found.
3. **Given** a logged-in member (non-admin) attempts to update or delete any order, **Then** the request is rejected as forbidden.
4. **Given** no one is logged in, **When** an update or delete is attempted, **Then** the request is rejected as unauthenticated.

---

### User Story 6 - Discount and note captured on the order (Priority: P3)

Staff or the ordering flow can record a discount applied to an order and a free-text note (e.g., delivery instructions, promo context) alongside it, visible wherever order details are shown.

**Why this priority**: Useful business metadata but does not block guest checkout (Story 1) or order tracking (Story 2) from delivering value on their own.

**Acceptance Scenarios**:

1. **Given** an order is being created or updated, **When** a discount value is supplied, **Then** it is stored on the order and reflected in the order's total.
2. **Given** an order is being created or updated, **When** a note is supplied, **Then** it is stored on the order and returned in full when the order is retrieved.
3. **Given** no discount or note is supplied, **When** the order is created, **Then** it is created successfully with discount defaulting to no reduction and note absent.

---

### Edge Cases

- What happens when no authenticated session is present at checkout and `name` or `phone` is missing? System rejects the order (see FR-003).
- What happens when a supplied discount exceeds the order's total amount (would drive the payable total negative)? System MUST reject the order in that case (see FR-006).
- What happens when guest `email` or `phone` is present but malformed?
- Two concurrent order creations must never receive the same tracking reference.
- What happens when a logged-in member supplies a `userId` in the request body that isn't their own? System MUST ignore it and use the authenticated identity instead (see FR-011) — it MUST NOT create an order linked to someone else's account.
- What happens when the tracking-hash lookup is called with a syntactically plausible but non-existent `hash`? System MUST return a not-found response, not an error.
- What happens when a member tries to view another member's order by id? System MUST respond as not-found, not forbidden, so order existence isn't leaked to non-owners (see FR-014).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST allow an order to be created with no authenticated session (guest order).
- **FR-002**: System MUST continue to support creating an order that is linked to an existing user account, when the request carries a valid authenticated session (see FR-011 for how that link is determined).
- **FR-003**: System MUST capture guest contact fields — `name`, `phone`, `email` — on an order. When no authenticated session is present, `name` and `phone` are REQUIRED; `email` remains optional in all cases. When an authenticated session is present, all three remain optional.
- **FR-004**: System MUST generate a unique tracking reference (`hash`) automatically for every order at creation time; callers MUST NOT be able to set or override it.
- **FR-005**: System MUST reject order creation if the generated tracking reference collides with an existing order's reference (practically prevented by using a UUID, but the guarantee of uniqueness MUST hold).
- **FR-006**: System MUST allow an optional `discount` to be recorded on an order, as a flat monetary amount subtracted from the line-item total to produce the payable total. Discount defaults to zero when not supplied. System MUST reject a discount greater than the order's line-item total.
- **FR-007**: System MUST allow an optional free-text `note` to be recorded on an order, with no functional effect on order processing.
- **FR-008**: System MUST return `name`, `phone`, `email`, `discount`, `note`, and `hash` in order read responses (single order and list) wherever other order fields are already returned.
- **FR-009**: System MUST validate guest contact fields when present (well-formed email, well-formed phone) using the same validation standard applied to other user-supplied contact data in the system.
- **FR-010**: System MUST NOT require authentication to create a guest order, consistent with the existing public order-creation behavior.
- **FR-011**: When order creation is called with a valid authenticated session, System MUST derive the linked user from that session and MUST ignore any `userId` supplied in the request body. Order creation without a session continues to produce a guest order (FR-001).
- **FR-012**: System MUST provide a public (no authentication required) way to retrieve a single order by its tracking reference (`hash`), returning a not-found response when no order matches.
- **FR-013**: System MUST require authentication to list orders or retrieve an order by its internal id; both MUST reject unauthenticated requests.
- **FR-014**: A non-admin authenticated user (member) MUST only see orders linked to their own account through the list and by-id detail operations; requesting another account's order by id MUST respond as not-found (not forbidden), so existence is not leaked to non-owners.
- **FR-015**: An admin MUST be able to list and view any order via the same list/detail operations, regardless of which account it is linked to (or none, for guest orders).
- **FR-016**: System MUST restrict updating an order's status to admin users only; non-admin authenticated requests MUST be rejected as forbidden, unauthenticated requests MUST be rejected as unauthenticated.
- **FR-017**: System MUST restrict deleting an order to admin users only, with the same forbidden/unauthenticated rejection rules as FR-016.

### Key Entities

- **Order**: A purchase record. Existing attributes: linked user (now optional; when present, always derived from the authenticated session rather than client input), line items, status, total amount, timestamps. New attributes: unique tracking reference (`hash`), discount applied, free-text note, and guest contact details (`name`, `phone`, `email`) used when no linked user account exists.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A shopper with no account can complete an order end-to-end (submit order, receive confirmation reference) without being prompted to register or log in.
- **SC-002**: 100% of orders created after this feature ships have a unique, non-blank tracking reference.
- **SC-003**: Existing account-linked checkout continues to succeed with no change in behavior or output shape for callers that don't use the new fields (no regression).
- **SC-004**: Orders with a discount recorded show the discount reflected in what the customer is asked to pay, verifiable by comparing pre- and post-discount totals.
- **SC-005**: A guest can retrieve their order's current status at any time after checkout using only the tracking reference they were given — no account, password, or internal id required.
- **SC-006**: A member never sees another member's order through the order list or detail views, verified across at least two distinct member accounts.
- **SC-007**: Only admin accounts can change an order's status or delete an order; 100% of non-admin attempts (member or unauthenticated) are rejected.

## Assumptions

- "Hash" refers to a system-generated unique identifier (UUID) used as an external tracking/reference value for the order — not a checksum of order content and not a password/security hash.
- Existing stock validation and total-amount calculation from line items are out of scope for behavior changes beyond accommodating the optional linked-user relationship and the confirmed discount adjustment.
- Guest contact fields (`name`, `phone`, `email`) apply to the order itself, not to creating or updating a user account record.
- **Revised** (superseding the original "no auth changes" assumption): order endpoints are no longer uniformly public. Creation and hash-based tracking stay public; list, by-id detail, status update, and deletion now require authentication, with ownership/role restrictions per FR-013–FR-017. This was scoped in during `/speckit-tasks` based on explicit user direction (see Amendment note above).
- Member-vs-owner mismatches on by-id detail return 404 rather than 403, to avoid confirming another account's order exists — a security-hygiene default, not separately requested, chosen because no reasonable alternative avoids the information leak.
- Existing unbounded `GET /orders` list has no pagination; this feature does not add it (out of scope — not requested here, tracked as pre-existing constitution gap, not introduced or worsened by this change since results are now filtered to a single member's typically-small order set, or admin's full set as before).
