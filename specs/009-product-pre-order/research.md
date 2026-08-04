# Phase 0 Research: Product Pre-Order

No `[NEEDS CLARIFICATION]` markers remain in the Technical Context (the two scope-defining questions —
pre-order trigger mechanism and payment timing — were resolved with the user during `/speckit-specify`).
This document records the implementation-approach decisions needed to move from spec to design.

## Decision 1: Where pre-order field validation lives

**Decision**: Validate the `isPreOrder` / `preOrderAvailableDate` pair at the service layer
(`ProductsService.create` / `update`), not purely with `class-validator` decorators on the DTO.

**Rationale**: `UpdateProductDto extends PartialType(CreateProductDto)`, so a `PATCH` request may send
only `{ isPreOrder: true }` (relying on a `preOrderAvailableDate` set in a previous request) or only
`{ preOrderAvailableDate: "..." }` (toggling the date on an already-enabled product). Correctness
requires validating the **merged** state (existing document + incoming patch), which a DTO-level
`@ValidateIf` cannot see. `class-validator` decorators still handle field-shape validation (the date
must be a valid ISO date string when present); the cross-field "if pre-order is enabled, a future date
must exist" rule is enforced in the service after loading the current document.

**Alternatives considered**:
- *Mongoose schema-level conditional `required`*: rejected — Mongoose validators run against the
  document being saved via `findByIdAndUpdate`, which by default does not re-run full-document
  validators against merged state without extra config (`runValidators` + custom context), and the
  error shape wouldn't match the project's existing `BadRequestException` convention from services.
- *DTO-level `@ValidateIf` only*: rejected for `update` — works fine for `create` (full payload always
  present) but cannot see prior state for `PATCH`, so it was rejected as incomplete rather than unsound. Used for `create()` only, service-layer check is authoritative for `update()`.

## Decision 2: How order creation handles pre-order quantity vs. stock

> **Superseded (Round 2)**: The original decision below (split into fulfilled + pending sub-items) was
> replaced per an explicit follow-up request: pre-order line items now ignore stock entirely. The
> original text is kept struck through for history; the current rule follows immediately after.

**Current decision**: In `OrdersService.create`, when a requested line item's product has
`isPreOrder === true`, the stock check is skipped entirely and `productsService.update` (stock
decrement) is never called for that line — the full requested quantity is pushed as a single
`OrderItem` with `isPreOrder: true`, `fulfillmentStatus: Pending`, and `preOrderAvailableDate`
snapshotted from the product, regardless of the product's current `stock` value (including when stock
would have been sufficient to cover it). Products with `isPreOrder === false` keep the original
behavior unchanged: reject if `stock < requestedQty`, otherwise decrement stock and push one
`fulfillmentStatus: Fulfilled` item.

**Rationale**: Simplicity per explicit request — decouples pre-order line items from stock bookkeeping
entirely rather than partially reconciling them at order time. This also removes the edge case of a
single requested line producing two `OrderItem` sub-documents.

**Consequence**: `spec.md`'s Acceptance Scenario 2 and Edge Case 5 under User Story 2 (which describe
the old split-by-availability behavior) are now stale and should be revised in a follow-up
`/speckit-specify` or manual edit pass; this file and `data-model.md`/`contracts/orders-api.md` were
updated to match the implementation, but the spec itself was intentionally left for the user to amend.

<details>
<summary>Original (superseded) decision</summary>

~~**Decision**: In `OrdersService.create`, for each requested line item on a product with
`isPreOrder === true`: compute `fulfillableQty = min(product.stock, requestedQty)` and
`pendingQty = requestedQty - fulfillableQty`. Emit up to two `OrderItem` sub-documents for that line
(same `product`, `color`, `size`, `unitPrice`) — one with `fulfillableQty` and
`fulfillmentStatus: Fulfilled`, `isPreOrder: false`; one with `pendingQty` and
`fulfillmentStatus: Pending`, `isPreOrder: true`, `preOrderAvailableDate` snapshotted from the product.
Only `fulfillableQty` is decremented from `product.stock` (never below zero). Products with
`isPreOrder === false` keep today's exact behavior: reject if `stock < requestedQty`.~~

~~**Rationale**: Matches spec Edge Case ("mix of quantities where part is covered by stock and part
requires pre-order") and Acceptance Scenario 2 (ordering more than current stock succeeds as a
pre-order) without changing pricing math — `unitPrice` is the same regardless of split, so
`lineItemSum` accumulation is unaffected by the split, it just sums both sub-items' `quantity * unitPrice`.~~

~~**Alternatives considered**:~~
~~- *Single `OrderItem` per requested line, always fully flagged pre-order if any quantity is pending*:
  rejected — would incorrectly mark the in-stock portion as pending/pre-order too, so a customer
  buying 1 in-stock + 4 pre-order units of the same product would have all 5 reported as "pending"
  and the 1 in-stock unit's stock would never be decremented, corrupting inventory counts.~~
~~- *Reject the whole order if any line item exceeds stock, even with pre-order enabled*: rejected —
  contradicts FR-004 and Acceptance Scenario 1/2 directly.~~

</details>

## Decision 3: New enum scope (`fulfillmentStatus`)

**Decision**: Add `OrderItemFulfillmentStatus` with exactly two values for this slice: `Fulfilled` and
`Pending`. Do not add `ReadyToFulfill` / `Shipped` / `Cancelled` yet.

**Rationale**: Those additional states belong to User Story 3 (fulfillment reconciliation) and User
Story 4 (cancellation), which are out of scope for this plan per the user's explicit scoping to
"product entity, product endpoints, order creation logic." Adding unused enum states now would violate
Principle V (YAGNI) — they carry no behavior until the reconciliation logic that transitions between
them is designed. The two values used here are the minimum groundwork so a future migration isn't
needed to introduce the field itself.

**Alternatives considered**:
- *Full 4-state enum now, logic later*: rejected as speculative/unused code per Principle V.
- *Boolean `isPending` instead of an enum*: rejected — an enum reads clearly at the `OrderItem` level
  and matches the project's existing convention of `enum`-typed status fields (`OrderStatus`,
  `PaymentMethod`).

## Decision 4 (Round 2): `Order.address` is unconditionally required

**Decision**: `address` is a required field on `Order`/`CreateOrderDto` for every order — guest and
member alike — unlike `name`/`phone`, which are optional at the DTO level and only conditionally
required for guests (enforced in `OrdersService.create`).

**Rationale**: The follow-up request used the word "required" without qualification, and a delivery
address is needed regardless of whether the buyer is logged in, so the unconditional reading was taken
as the literal and more sensible default. This was flagged back to the user as a judgment call rather
than assumed silently.

**Alternatives considered**:
- *Conditionally required only for guests (mirroring `name`/`phone`)*: rejected as the less literal
  reading of "required"; also less sensible business-wise, since member orders need a delivery address
  just as much as guest orders do.
