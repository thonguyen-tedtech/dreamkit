# Research: Discount Code Management

**Feature**: `008-discount-code-management` | **Date**: 2026-07-10

All items below are settled as implementation-level decisions with no remaining `NEEDS CLARIFICATION` markers (spec.md's two open questions were resolved with stated defaults during `/speckit-specify`).

## R1: Entity and module naming

**Decision**: New Mongoose entity `DiscountCode` in a new `src/discount-codes/` module (`DiscountCodesModule`, `DiscountCodesService`, `DiscountCodesController`), collection `discountcodes`.

**Rationale**: Keeps this feature's admin-managed promo-code concept unambiguously separate from the existing `Order.discount` flat amount field (feature 007). Matches spec.md's Assumptions section, which already flagged this naming collision risk.

**Alternatives considered**: Naming it `Discount` — rejected: too easily confused with `Order.discount` in code review and API docs.

## R2: Code normalization and uniqueness

**Decision**: Store `code` normalized to uppercase + trimmed on both create and update; the checkout lookup in `OrdersService.create` also uppercases the caller-supplied code before querying. A unique index enforces one `DiscountCode` per normalized code.

**Rationale**: Promo codes are conventionally treated case-insensitively by shoppers (`summer10` and `SUMMER10` should be the same code) — case-sensitive matching would silently reject valid codes on trivial casing differences, a real-world UX papercut. Normalizing once at the boundary (DTO/service) keeps the uniqueness index simple (still a plain unique index, no collation config needed).

**Alternatives considered**: Case-sensitive storage/matching — rejected as a needless UX foot-gun with no offsetting benefit. MongoDB collation-based case-insensitive index — rejected: more moving parts than just normalizing the string before it's ever written or queried (Principle V, Simplicity).

## R3: Redemption calculation order (percent code + existing flat discount)

**Decision**: In `OrdersService.create`, after computing `lineItemSum` from line items:
1. If a `discountCode` was supplied, resolve it via `DiscountCodesService.resolveForCheckout(code, lineItemSum)` (R4) and compute `percentOffAmount = lineItemSum * (discountCode.percent / 100)`.
2. Compute `afterPercent = lineItemSum - percentOffAmount`.
3. If a flat `discount` was also supplied (existing 007 field, unchanged in shape), validate `discount <= afterPercent` (`BadRequestException` otherwise — same error style as before, just now compared against the post-percent amount rather than the raw line-item sum) and subtract it: `totalAmount = afterPercent - discount`.
4. Both the resolved `discountCode.code` (normalized) and the percent applied are stored on the order (`Order.discountCode`, `Order.discountPercent`) for FR-013; the flat `discount` field's own storage is unchanged from 007.

**Rationale**: Directly implements spec.md's Assumption "Percent-off is a whole-order percentage applied to the order's line-item total (before the existing flat discount, if both were somehow present)" — percent discount is computed off the full line-item sum, and the flat discount then applies to what's left, so the two never double-count the same money.

**Alternatives considered**: Applying flat discount first, then percent off the remainder — rejected: contradicts the order stated in spec.md's Assumptions, and would make the percent discount's effective value depend on whether a flat discount was also present, which is a confusing invariant to reason about (Principle V).

## R4: `DiscountCodesService.resolveForCheckout` — single validation entry point

**Decision**: `DiscountCodesService.resolveForCheckout(code: string, orderTotal: number): Promise<DiscountCodeDocument>` encapsulates all three checkout-time rules from spec.md (FR-011, FR-012): throws `BadRequestException` if no active code matches (covers both "does not exist" and "inactive" — same message/status, since distinguishing them to the caller isn't required by spec and would let a caller probe for the existence of inactive codes) and throws `BadRequestException` if `orderTotal < code.minOrderTotal`. `OrdersService.create` calls this once and uses the returned document's `percent` for the calculation in R3.

**Rationale**: Keeps discount-domain validation rules inside `DiscountCodesService` (the module that owns the `DiscountCode` schema), matching the existing pattern where `ProductsService` owns stock/price lookups and `OrdersService` orchestrates. All rejections surface as `400`, consistent with the sibling insufficient-stock and discount-exceeds-total checks already in `OrdersService.create` (same request, same validation phase).

**Alternatives considered**: Separate `findByCode` + inline checks in `OrdersService` — rejected: scatters `DiscountCode` business rules (what counts as "valid") across two services, and duplicates the "not found vs. inactive → same rejection" decision at the call site instead of once in the owning service.

## R5: No public discount-code endpoints

**Decision**: Every `DiscountCodesController` route (create, list, detail, update, delete) is `@Roles(UserRole.Admin)` — there is no public "look up / preview a code" endpoint. Redemption happens implicitly through `POST /orders`'s `discountCode` field, validated server-side.

**Rationale**: Matches FR-008 (all CRUD restricted to admin) and spec.md's scope, which never asks for a customer-facing code browser. Avoids a needless enumeration surface — a public lookup endpoint would let anyone probe which codes exist, their percent, and their minimum order total before they're announced.

**Alternatives considered**: A public `GET /discount-codes/:code/preview` for showing the discount before checkout — rejected: not requested, and enumerable without rate limiting is a minor information-disclosure risk (Principle IV) for a feature that doesn't need it — checkout-time validation already tells the shopper whether their code worked.

## R6: Remove `status` from `CreateOrderDto` (explicit scope addition from `/speckit-plan` arguments)

**Decision**: Remove the optional `status` field from `CreateOrderDto` entirely. `OrdersService.create` no longer reads `createOrderDto.status` — every order is created with the schema's default `OrderStatus.PENDING`, full stop. Changing an order's status after creation remains possible only via the existing admin-only `PATCH /orders/:id`.

**Rationale**: Explicitly requested alongside this feature. Also closes a pre-existing gap: previously any caller creating an order (including an unauthenticated guest) could set its initial `status` to any value (e.g., `delivered`), bypassing the normal pending → confirmed → shipped → delivered progression that only an admin should drive. Removing it is a small data-integrity improvement consistent with constitution Principle IV ("business invariants MUST be protected by default").

**Alternatives considered**: Keep `status` but restrict its value to `pending` only via a custom validator — rejected: strictly more code than removing the field, for the same end result (Principle V).

## R7: `Order` schema additions are a snapshot, not a live reference

**Decision**: `Order.discountCode` (string) and `Order.discountPercent` (number) store a snapshot of what was redeemed at checkout time — not a Mongoose `ref` to the `DiscountCode` document.

**Rationale**: Matches spec.md's edge case: "deleting the code does not retroactively change past orders." A live reference would `populate()` to `null` (or require `orphanedRefs` handling) once a `DiscountCode` is deleted, silently losing the historical record of what discount was actually applied. A denormalized snapshot at the moment of redemption is immune to later edits or deletion of the `DiscountCode` — exactly the durability the spec asks for.

**Alternatives considered**: `ref: 'DiscountCode'` with `populate` — rejected: breaks the "historical order keeps its already-applied discount" requirement once the code is edited (percent changed) or deleted.

## R8: Pagination on `GET /discount-codes`

**Decision**: `DiscountCodesService.findAll` follows the existing `PaginatedResult<T>` / `ListDiscountCodesQueryDto` convention (`page` default 1, `limit` default 20, max 100) — same shape as `ProductsService.findAll` / `ContactsService.findAll`.

**Rationale**: Constitution mandates pagination on list endpoints (Principle III). No reason for `DiscountCode` to be the exception; reusing the established `PaginatedResult` interface costs nothing new.

**Alternatives considered**: Unbounded list (matching `OrdersService.findAll`, which predates the pagination convention and was left as-is in feature 007 as an explicitly-flagged pre-existing gap) — rejected for a *new* list endpoint: there's no excuse to introduce a fresh unbounded list when the paginated pattern is already established and required going forward.
