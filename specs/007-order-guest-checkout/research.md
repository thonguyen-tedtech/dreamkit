# Research: Guest Order Checkout & Order Metadata

**Feature**: `007-order-guest-checkout` | **Date**: 2026-07-10

All items below were either resolved during `/speckit-specify` (via user Q&A, see spec.md) or are settled here as implementation-level decisions with no remaining `NEEDS CLARIFICATION` markers.

## R1: Tracking reference (`hash`) generation

**Decision**: Generate with Node's built-in `crypto.randomUUID()` (UUID v4) as a Mongoose schema-level default (`default: () => randomUUID()`), stored as a `String` field with a `unique` index.

**Rationale**: `randomUUID()` is available in Node's standard library (Node 14.17+) — no new dependency required, satisfying the constitution's "new dependencies MUST justify their cost" rule (Principle V). UUID v4 collision probability is negligible (~2^-122 per pair), so a unique index is sufficient to guarantee FR-005 without extra retry logic.

**Alternatives considered**:
- `uuid` npm package — rejected: duplicates functionality already in Node core.
- Mongo `ObjectId` reused as the "hash" — rejected: the whole point of this field is an external reference distinct from the internal `_id` (spec Assumptions).
- Manual collision-retry loop on insert — rejected as speculative engineering (YAGNI, Principle V); UUID collision risk is not a real-world concern at this scale.

## R2: Discount semantics

**Decision** (confirmed with user during `/speckit-specify`): `discount` is a flat monetary amount, same currency unit as `unitPrice`/`totalAmount`. `OrdersService.create` computes the line-item sum first, validates `discount <= lineItemSum` (else `400 BadRequestException`, mirroring the existing insufficient-stock error style), then stores `totalAmount = lineItemSum - discount`.

**Rationale**: Matches FR-006. No new "subtotal" field is introduced — the pre-discount line-item sum is trivially derivable as `totalAmount + discount` if a caller needs it, keeping the schema minimal (Principle V, Simplicity).

**Alternatives considered**:
- Percentage-based discount — rejected by user during clarification.
- Separate `subtotal` + `payableAmount` fields — rejected: redundant with `totalAmount` + `discount`, adds schema surface with no behavior it enables.

## R3: Guest contact field validation (conditional requirement) — **superseded by R7, see below**

**Original decision** (from `/speckit-specify`, before the RBAC amendment): use class-validator's `@ValidateIf(o => !o.userId)` on `name`/`phone` in `CreateOrderDto`. This assumed "guest vs. member" was determined by whether the request body contained a `userId`.

**Why this changed**: FR-011 (added in the 2026-07-10 `/speckit-tasks` amendment) now derives order ownership from the caller's JWT, and explicitly ignores any `userId` supplied in the body. That makes `o.userId` meaningless as the guest/member signal — a guest could still put an arbitrary `userId` in the body (which is now ignored), so `@ValidateIf(o => !o.userId)` would incorrectly treat that request as "member" and skip the name/phone requirement.

**Current decision**: `name`, `phone`, and `email` are all unconditionally `@IsOptional()` in `CreateOrderDto` (still validated for shape when present — `@IsString() @MaxLength(...)` / `@IsEmail()`). The "required when guest" rule is enforced in `OrdersService.create`, using the actual authenticated user resolved by `OptionalJwtAuthGuard` (or its absence) — not the DTO body — as the guest/member signal: if no authenticated user is present and `name` or `phone` is missing, throw `BadRequestException`. `userId` is removed from `CreateOrderDto` entirely (see R7) since it is no longer read.

**Rationale**: The guest/member distinction is a property of the *request's authentication state*, not of the request body — `class-validator` decorators only see the DTO instance, with no access to `req.user`. Business rules that depend on request/auth context are already handled at the service layer elsewhere in this codebase (e.g. the existing insufficient-stock `BadRequestException` in `OrdersService.create`), so this follows the established pattern rather than forcing a context-blind field into the DTO.

**Alternatives considered**:
- Custom `@ValidatorConstraint` class reading a body flag — rejected: still can't see `req.user`; would require the client to self-report guest/member status, which is exactly the spoofing risk FR-011 closes.
- A custom `ValidationPipe`/interceptor that injects auth state into the DTO before `class-validator` runs — rejected: significantly more machinery than a single `if` check in the service, for the same outcome (Principle V, Simplicity).

## R4: Contact field validation style (`name`, `phone`, `email`, `note`)

**Decision**: Mirror the existing `CreateContactDto` conventions (`src/contacts/dto/create-contact.dto.ts`): `name` — `@IsString() @MaxLength(100)`; `phone` — `@IsString() @MaxLength(30)`; `email` — `@IsEmail()`; `note` — `@IsString() @IsOptional() @MaxLength(2000)` (reusing the contact `message` cap as a reasonable bound for free text).

**Rationale**: FR-009 requires the same validation standard already used elsewhere in the codebase for contact data — reusing the pattern keeps the codebase consistent (Principle I) instead of inventing a new convention.

**Alternatives considered**: A dedicated phone-format validator (e.g. `libphonenumber-js` via `@IsPhoneNumber()`) — rejected: not used anywhere else in the codebase and not requested; would be a new dependency for a requirement the spec doesn't ask for.

## R5: Schema-level requiredness vs. enforcement layer

**Decision**: At the Mongoose schema level, `user`, `name`, `phone`, `email`, `note` are all `required: false` (or simply optional/no `required`). The conditional "required when guest" rule from FR-003 is enforced in `OrdersService.create` (see R3), based on the authenticated user resolved from the request — not in the schema, and not in `CreateOrderDto` (which cannot see auth context).

**Rationale**: The schema must accommodate both account-linked orders (no guest fields) and guest orders (no `user`) — a schema-level `required: true` on any of these fields would break the other order type. Conditional business rules belong in the service layer here specifically because the condition depends on request/auth context, consistent with how the rest of the codebase (e.g. `UsersService.assertLastAdmin`) keeps invariants in the service layer rather than the schema.

**Alternatives considered**: Mongoose conditional-required functions (`required: function() { return !this.user }`) — rejected: schema-level hooks run at `.save()` time and have no visibility into "was this request authenticated," only into the document's own field values, which is exactly the signal R3 established is unreliable (a guest could still set `order.user` to be undefined regardless).

## R6: Response shape / no sanitization layer needed

**Decision**: No new sanitization step is needed for order reads. Unlike `UsersService.sanitizeUser` (which strips `password`), none of the new order fields (`hash`, `discount`, `note`, `name`, `phone`, `email`) are sensitive — they are returned as-is via the existing `.populate(['user', 'items.product'])` + Mongoose `toJSON` path already used in `OrdersService.findAll`/`findOne`/`update`.

**Rationale**: Satisfies FR-008 with zero new code — the existing controller/service response path already returns full documents.

## R7: Optional authentication on `POST /orders` (2026-07-10 amendment)

**Decision**: Add a small `OptionalJwtAuthGuard` (`src/auth/guards/optional-jwt-auth.guard.ts`) extending `AuthGuard('jwt')` that overrides `handleRequest` to never throw — it returns the validated user if a valid token was presented, or `undefined` otherwise, and always allows the request through. Apply it via `@UseGuards(OptionalJwtAuthGuard)` on `POST /orders` *in addition to* `@Public()`. `OrdersController.create` reads the resolved user via `@CurrentUser()` and passes it to `OrdersService.create(dto, currentUser)`, which uses it both to set `order.user` and to decide whether `name`/`phone` are required (R3). `userId` is removed from `CreateOrderDto` — it is never read once ownership comes from the JWT.

**Rationale**: The existing `JwtAuthGuard` (`src/auth/guards/jwt-auth.guard.ts`) short-circuits entirely on `@Public()` routes — `super.canActivate()` (the actual Passport JWT check) is never called, so `req.user` is never populated even if the caller sent a valid token. FR-011 requires deriving the order owner from a JWT *when present*, while still accepting guest requests with no token at all. `@Public()` alone can't express "auth optional"; a second, purpose-built guard applied at the method level is the standard NestJS pattern for optional authentication and requires no new dependency.

**Alternatives considered**:
- Split into two endpoints (`POST /orders` guest-only, `POST /orders/mine` authenticated) — rejected: contradicts the spec's requirement that member and guest use the same creation flow, and doubles the DTO/route surface for no behavioral gain.
- Manually decode the JWT inside `OrdersService.create` — rejected: bypasses the guard/strategy layer that already handles token extraction (header or cookie), expiry, and user lookup; duplicating that logic in a service violates the existing controller→service→persistence layering (Principle I).

## R8: Ownership filtering and the 404-vs-403 choice on order detail

**Decision**: `OrdersService.findAll(currentUser)` and `findOne(id, currentUser)` take the requesting user (from `@CurrentUser()`) and apply filtering in the query/response: non-admin users only ever see orders where `order.user` equals their own id; a non-admin requesting another user's order by id gets the same `NotFoundException` as a genuinely missing id. Admins bypass the filter entirely.

**Rationale**: Directly implements FR-014/FR-015 and the confirmed "member sees own orders, admin sees all" design. Returning 404 instead of 403 for an ownership mismatch avoids confirming to a non-owner that a given order id exists under someone else's account (spec Assumptions).

**Alternatives considered**: Return 403 for ownership mismatches (matches the existing `RolesGuard` role-mismatch behavior) — rejected: role mismatches (RolesGuard) don't leak per-resource information, but an ownership 403 on a specific order id would confirm the order exists, which a 404 does not.

## R9: Guest tracking route shape and ordering

**Decision**: `GET /orders/track/:hash` is a new, separate, always-`@Public()` route, distinct from `GET /orders/:id` (now authenticated). Declared in the controller so both exist; because they have different path shapes (`/orders/track/:hash` has two segments after `/orders`, `/orders/:id` has one), there is no routing ambiguity regardless of declaration order.

**Rationale**: Matches the confirmed design choice — keeps hash-based lookup (public, guest-facing, no `ParseObjectIdPipe`) fully separate from id-based lookup (now authenticated, ownership-filtered), so each can carry independent auth rules without a combined/branching handler.

**Alternatives considered**: See spec.md's original clarification question — reusing `GET /orders/:id` for both was rejected because it would force the same handler to carry two different auth models (public-by-hash vs. authenticated-by-id) at once.

## R10: Test coverage strategy

**Decision**:
- New `src/orders/orders.service.spec.ts` (unit, Jest) — first test file for `OrdersService`; constitution requires ≥80% statement coverage on this changed service. Covers: discount reduces `totalAmount`; discount greater than line-item sum throws `400`; every created order has a non-empty `hash`; existing stock-check/product-lookup behavior is unchanged when `userId` is present; ownership filtering in `findAll`/`findOne` (admin sees all, member sees own, member gets `NotFoundException` on another member's order); `findByHash` returns the matching order or throws `NotFoundException`.
- New `test/orders-rbac.e2e-spec.ts` (e2e, named to match the `products-rbac.e2e-spec.ts` / `contacts-rbac.e2e-spec.ts` convention) — covers the conditional DTO validation and the full auth/RBAC surface end-to-end (real `ValidationPipe` + real guards), since both `@ValidateIf` and the optional-auth/ownership behavior are only meaningfully observable through the full request pipeline. Scenarios: guest order with `name`+`phone` → `201`; guest order missing `phone` → `400`; member order (JWT present, no body `userId`) → `201`, linked to the JWT identity; a body-supplied `userId` is ignored when a JWT is present; two orders created back-to-back have distinct `hash`; `GET /orders/track/:hash` returns the order with no auth; unknown hash → `404`; `GET /orders`/`GET /orders/:id` without a JWT → `401`; member sees only their own orders and gets `404` for another member's order id; admin sees all orders; `PATCH /orders/:id` and `DELETE /orders/:id` → `403` for member, `401` unauthenticated, `200`/`204` for admin.

**Rationale**: Matches the project's existing split — `products.service.spec.ts` for business logic, `products-rbac.e2e-spec.ts` / `contacts-rbac.e2e-spec.ts` for DTO+pipeline+RBAC behavior through the real app. `OrdersService` currently has no unit test file at all, so this feature also closes that pre-existing gap for the code paths it touches (Principle II).
