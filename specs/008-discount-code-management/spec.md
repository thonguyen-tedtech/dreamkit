# Feature Specification: Discount Code Management

**Feature Branch**: `008-discount-code-management`

**Created**: 2026-07-10

**Status**: Draft

**Input**: User description: "build discount feature. Admin CRUD discount modal with require fields: hash, percent, status, discription, required min order total amount,..." — clarified as: "Admin-managed discount/coupon codes: full CRUD (create, read, update, delete) for discount records with fields including a unique hash/code, a percent-off value, a status (active/inactive or similar), a description, and a required minimum order total for the discount to be eligible. Admins manage these through the API; the discount is applied to qualifying orders at checkout."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Admin creates a discount code (Priority: P1)

An admin wants to launch a promotion, so they create a new discount code specifying its code, the percentage it takes off, a description for internal reference, and the minimum order total a customer must reach to use it.

**Why this priority**: Without the ability to create discount codes, no other part of this feature (listing, editing, deactivating, or applying them at checkout) has anything to operate on.

**Independent Test**: As an admin, submit a new discount code with all required fields and confirm it is created and retrievable afterward.

**Acceptance Scenarios**:

1. **Given** an admin is logged in, **When** they create a discount code with a unique code, a valid percent-off value, a description, and a minimum order total, **Then** the discount code is created with an active status by default.
2. **Given** an admin submits a code that already exists, **When** they attempt to create it, **Then** the request is rejected as a conflict.
3. **Given** a non-admin (member or unauthenticated) attempts to create a discount code, **Then** the request is rejected.

---

### User Story 2 - Admin views and manages existing discount codes (Priority: P1)

An admin wants to review all discount codes that have been set up, look at one in detail, update its details (e.g., change the percent-off, description, or minimum order total, or deactivate it), and remove ones that are no longer needed.

**Why this priority**: Equally foundational to creation — a promotion program is unmanageable without the ability to see what exists and adjust or retire it.

**Independent Test**: As an admin, list discount codes, retrieve one by id, update one of its fields, deactivate it, and delete another — confirming each operation's effect is reflected on the next read.

**Acceptance Scenarios**:

1. **Given** discount codes exist, **When** an admin lists them, **Then** all discount codes are returned with their current details.
2. **Given** a discount code exists, **When** an admin requests it by id, **Then** its full details are returned.
3. **Given** a discount code exists, **When** an admin updates its percent, description, minimum order total, or status, **Then** the change is saved and reflected on the next read.
4. **Given** a discount code exists, **When** an admin deletes it, **Then** it is removed and no longer appears in the list or by-id lookup.
5. **Given** a non-admin (member or unauthenticated) attempts any of these operations, **Then** the request is rejected.

---

### User Story 3 - Discount code is applied to a qualifying order at checkout (Priority: P2)

A shopper (guest or member) checking out wants to redeem a discount code. They provide the code; if their order's total meets the code's minimum order total and the code is active, the discount is applied and reduces what they pay.

**Why this priority**: Delivers the actual business value of the promotion program, but depends on discount codes existing (Stories 1–2) and is a separable checkout-time behavior that can be verified independently once codes exist.

**Independent Test**: Create an active discount code with a minimum order total; place an order that meets that minimum and supplies the code, and confirm the order's payable total reflects the percent-off; place an order below the minimum with the same code and confirm it is rejected.

**Acceptance Scenarios**:

1. **Given** an active discount code exists with a minimum order total, **When** a shopper checks out with a qualifying order (line-item total at or above the minimum) and supplies the code, **Then** the order's payable total is reduced by the code's percentage.
2. **Given** the same discount code, **When** a shopper checks out with an order below the minimum order total, **Then** the checkout is rejected for that code.
3. **Given** a discount code is inactive, **When** a shopper attempts to use it at checkout, **Then** the checkout is rejected for that code.
4. **Given** a shopper supplies a code that does not exist, **When** they check out, **Then** the checkout is rejected for that code.

---

### Edge Cases

- What happens when an admin tries to update a discount code's code/hash to one that already belongs to another discount code? System MUST reject it as a conflict, same as on create.
- What happens when percent is set outside a valid range? System MUST reject a percent value below 1 or above 100 (see FR-001, Assumptions).
- What happens when a discount code is deleted while an order that already redeemed it still exists? The historical order keeps its already-applied discount; deleting the code does not retroactively change past orders.
- What happens when two shoppers redeem the same discount code at the same time? Both succeed independently — this feature does not limit how many times a code can be used in total. [See Assumptions.]

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST allow an admin to create a discount code with: a unique, admin-supplied code/hash, a percent-off value between 1 and 100 (inclusive), a description, and a minimum order total.
- **FR-002**: System MUST reject creating a discount code whose code/hash duplicates an existing one, as a conflict.
- **FR-003**: System MUST default a newly created discount code's status to active unless the admin explicitly sets it otherwise.
- **FR-004**: System MUST allow an admin to list all discount codes.
- **FR-005**: System MUST allow an admin to retrieve a single discount code by its id, returning a not-found response if it doesn't exist.
- **FR-006**: System MUST allow an admin to update a discount code's percent, description, minimum order total, and status; an update that changes the code/hash to one already used by another discount code MUST be rejected as a conflict.
- **FR-007**: System MUST allow an admin to delete a discount code.
- **FR-008**: System MUST restrict all discount code create, list, detail, update, and delete operations to admin users; non-admin authenticated requests MUST be rejected as forbidden, unauthenticated requests MUST be rejected as unauthenticated.
- **FR-009**: System MUST allow a shopper (guest or member) to supply a discount code during order checkout.
- **FR-010**: System MUST apply the discount code's percentage to reduce the order's payable total when the order's line-item total is at or above the code's minimum order total and the code is active.
- **FR-011**: System MUST reject checkout with a supplied discount code when the order's line-item total is below that code's minimum order total.
- **FR-012**: System MUST reject checkout with a supplied discount code that is inactive or does not exist.
- **FR-013**: System MUST record which discount code (if any) was applied to an order, so the applied discount is visible when the order is read back.

### Key Entities

- **DiscountCode**: An admin-managed promotional record, distinct from the flat per-order `discount` amount already supported on `Order` (feature 007). Attributes: unique code/hash, percent-off value, description, minimum order total required for eligibility, status (active/inactive), timestamps.
- **Order** (existing, extended): gains a reference to the discount code applied at checkout (if any), alongside its existing flat `discount` amount.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An admin can create, view, update, and delete a discount code entirely through the API, with each change visible on the very next read.
- **SC-002**: 100% of checkout attempts using an inactive, non-existent, or below-minimum-order discount code are rejected without reducing the order total.
- **SC-003**: 100% of checkout attempts using an active, qualifying discount code have their payable total correctly reduced by the code's percentage.
- **SC-004**: No two discount codes ever share the same code/hash.
- **SC-005**: Only admin accounts can manage discount codes; 100% of non-admin management attempts are rejected.

## Assumptions

- Percent-off is bounded to 1–100 inclusive — the industry-standard range for a percentage discount; 0 (no-op) and values above 100 are rejected.
- The code/hash is admin-supplied at creation (e.g., a human-readable promo code like `SUMMER10`), not system-generated — it is listed as a required field an admin fills in, unlike `Order.hash` (feature 007), which is a system-generated tracking reference the caller never supplies.
- The new `DiscountCode` entity is intentionally named distinctly from `Order.discount` (the existing flat per-order amount from feature 007) to avoid confusion — this feature does not rename or remove that existing field.
- A discount code has no usage limit and no expiry date in this feature (not requested) — it remains usable by any number of orders until an admin deactivates or deletes it. Usage caps/expiry can be added later if needed.
- Percent-off is a whole-order percentage applied to the order's line-item total (before the existing flat `discount`, if both were somehow present) — not per-line-item.
- Only one discount code may be applied per order in this feature; combining multiple codes on one order is out of scope.
