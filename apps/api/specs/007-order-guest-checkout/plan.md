# Implementation Plan: Guest Order Checkout & Order Metadata

**Branch**: `007-order-guest-checkout` | **Date**: 2026-07-10 | **Spec**: [spec.md](./spec.md)

**Input**: Add hash (UUID), discount, note, name, phone, and email fields to the Order schema; make `userId` optional so orders can be placed without an account (guest checkout).

**Amendment** (2026-07-10, `/speckit-tasks` scoping): Role-based access for order endpoints — guest creates/tracks via hash; member creates (JWT-linked) and views only their own orders via list/detail; admin updates status and deletes. See spec.md's Amendment note and User Stories 3–5.

## Summary

Extend the existing **OrdersModule** so `POST /orders` accepts an optional JWT: with a valid token the order is linked to that account (`name`/`phone` stay optional); without one it's a guest order requiring `name` + `phone`. Every order gets a server-generated unique `hash` (UUID v4, `node:crypto`) as an external tracking reference, retrievable by anyone via a new public `GET /orders/track/:hash`. `GET /orders`/`GET /orders/:id` now require authentication and are ownership-filtered (member sees only their own, admin sees all, mismatched ownership reads as 404). `PATCH /orders/:id` and `DELETE /orders/:id` are now admin-only. An optional flat `discount` reduces the stored `totalAmount`; an optional `note` is stored with no functional effect. One new small guard (`OptionalJwtAuthGuard`) is added; no new external dependencies.

## Technical Context

**Language/Version**: TypeScript 5.x / NestJS 11 / Node.js

**Primary Dependencies**: `@nestjs/mongoose`, `mongoose`, `class-validator`, existing JWT + `RolesGuard`/`Roles`/`CurrentUser` infrastructure from feature 003 (existing); `node:crypto` (`randomUUID`) for the tracking reference — no new package

**Storage**: MongoDB — `orders` collection (existing `Order` schema, extended)

**Testing**: Jest unit (`src/orders/orders.service.spec.ts`, new) + Jest e2e (`test/orders-rbac.e2e-spec.ts`, new, named per the `products-rbac`/`contacts-rbac` convention)

**Target Platform**: REST API under `/api` prefix

**Project Type**: web-service

**Performance Goals**: No change to existing p95 < 200ms target; ownership filtering on list/detail adds a `user` equality filter to an already-indexed-by-default `_id` lookup / existing find, no new N+1

**Constraints**: `hash` must be server-generated and immutable from the caller's perspective; `totalAmount` semantics change (now post-discount); list/detail/update/delete auth requirements are a breaking change for any existing caller that relied on those routes being public — documented, not silently absorbed

**Scale/Scope**: Single `OrdersModule` + one new guard in `src/auth/guards/`: entities, DTOs, service (`create`, `findAll`, `findOne`, ownership filtering, `findByHash`), controller (route guards/roles), OpenAPI contract, new unit + e2e tests

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Reference: `.specify/memory/constitution.md` v1.0.1

- [x] **Code Quality**: NestJS layering preserved (controller → service → Mongoose); DTOs use `class-validator` for every new field; no `userId` field left in `CreateOrderDto` for anything to trust
- [x] **Testing**: New `orders.service.spec.ts` (first unit test file for this service) + new `orders-rbac.e2e-spec.ts`; target ≥80% statement coverage on changed `OrdersService`
- [x] **Performance**: Async I/O only; ownership filter is a single indexed-field query condition, no N+1; `GET /orders` list remains unbounded (pre-existing gap, not introduced or worsened here — see data-model.md note)
- [x] **Security**: Authentication/authorization requirements now explicit in spec.md (FR-011–FR-017) before implementation, per constitution Principle IV; DTO validation on all new externally-supplied fields; `hash` and order ownership are both server-only, never accepted from the client; ownership mismatches return 404 (not 403) to avoid leaking resource existence
- [x] **Simplicity**: Reuses `node:crypto` instead of adding a `uuid` dependency; no new "subtotal" field; guest/member requiredness check is a single service-layer `if`, not a custom validator or interceptor; `OptionalJwtAuthGuard` is the minimal standard NestJS pattern for optional auth (~10 lines, no dependency)

**Post-design re-check**: Pass — see [research.md](./research.md) R1–R10 for the specific alternatives rejected on simplicity/security grounds.

## Project Structure

### Documentation (this feature)

```text
specs/007-order-guest-checkout/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/api.yaml
└── tasks.md              # /speckit-tasks
```

### Source Code

```text
src/
├── auth/
│   └── guards/optional-jwt-auth.guard.ts   # new — AuthGuard('jwt') that never throws
├── orders/
│   ├── entities/order.entity.ts        # user: required→optional; +hash, discount, note, name, phone, email
│   ├── dto/create-order.dto.ts         # userId removed; +discount, note, name, phone, email (all optional)
│   ├── dto/update-order.dto.ts         # unchanged (status only)
│   ├── orders.service.ts               # create(): auth-aware guest/member split, discount calc; findAll/findOne: ownership filter; +findByHash
│   ├── orders.controller.ts            # +OptionalJwtAuthGuard on POST; remove class-level @Public(); +GET /orders/track/:hash; +@Roles(Admin) on PATCH/DELETE
│   └── orders.module.ts                # unchanged
└── orders/orders.service.spec.ts (new)

test/
└── orders-rbac.e2e-spec.ts             # new
```

**Structure Decision**: Extend the existing `src/orders/` module in place; one new guard file under the existing `src/auth/guards/` directory (reusing the module that already owns `JwtAuthGuard`/`RolesGuard`). No new NestJS module.

## Phase 0: Research — Complete

See [research.md](./research.md) — 10 decisions: `hash` generation (R1), discount semantics (R2), guest contact validation moved to the service layer once ownership became JWT-derived (R3), contact-field validation style (R4), schema- vs. enforcement-layer requiredness (R5), response shape (R6), optional-auth guard (R7), ownership filtering + 404-vs-403 (R8), guest tracking route shape (R9), test strategy (R10).

## Phase 1: Design — Complete

| Artifact | Path | Status |
|----------|------|--------|
| Data model | [data-model.md](./data-model.md) | ✅ |
| API contract | [contracts/api.yaml](./contracts/api.yaml) | ✅ |
| Quickstart | [quickstart.md](./quickstart.md) | ✅ |

## Phase 2: Implementation Outline

### 1. `OptionalJwtAuthGuard` (`src/auth/guards/optional-jwt-auth.guard.ts`, new)

- Extends `AuthGuard('jwt')`; overrides `handleRequest(err, user)` to `return user || undefined` instead of throwing — request always proceeds, `req.user` is populated only if a valid token was presented.

### 2. Order schema (`src/orders/entities/order.entity.ts`)

- `user`: `required: true` → `required: false`
- Add `hash: string` — `required: true, unique: true, default: () => randomUUID()`
- Add `discount: number` — `default: 0`
- Add `name?: string`, `phone?: string`, `email?: string`, `note?: string` — no `required`

### 3. `CreateOrderDto` (`src/orders/dto/create-order.dto.ts`)

- Remove `userId` entirely.
- Add `discount?: number` — `@IsOptional() @IsNumber() @Min(0)`
- Add `name?: string` — `@IsOptional() @IsString() @MaxLength(100)`
- Add `phone?: string` — `@IsOptional() @IsString() @MaxLength(30)`
- Add `email?: string` — `@IsOptional() @IsEmail()`
- Add `note?: string` — `@IsOptional() @IsString() @MaxLength(2000)`

### 4. `OrdersService` (`src/orders/orders.service.ts`)

- `create(dto, currentUser?: UserDocument)`:
  - If `currentUser` absent: require `name` + `phone` (`BadRequestException` otherwise); leave `order.user` unset.
  - If `currentUser` present: set `order.user = currentUser._id`; skip the guest requiredness check.
  - Compute line-item sum, validate `discount <= lineItemSum` (`BadRequestException` otherwise), set `totalAmount = lineItemSum - (discount ?? 0)`.
  - `hash` comes from the schema default; no code needed here.
- `findAll(currentUser: UserDocument)`: if `currentUser.role !== Admin`, filter `{ user: currentUser._id }`; else no filter.
- `findOne(id, currentUser: UserDocument)`: fetch by id; if not admin and `order.user` doesn't match `currentUser._id` (or is unset — a guest order), throw `NotFoundException` same as a missing id.
- `findByHash(hash: string)`: new method, public — `findOne({ hash })`, `NotFoundException` if absent.
- `update`/`remove`: unchanged (authorization is enforced by the controller's `@Roles(Admin)`, not the service).

### 5. `OrdersController` (`src/orders/orders.controller.ts`)

- Remove class-level `@Public()`.
- `POST /orders`: `@Public()` + `@UseGuards(OptionalJwtAuthGuard)`; inject `@CurrentUser() user?: UserDocument`, pass to `ordersService.create(dto, user)`.
- `GET /orders/track/:hash`: new route, `@Public()`, calls `ordersService.findByHash(hash)`. Declared before or after `:id` — no collision (different path shape).
- `GET /orders`: no decorator (defaults to auth-required); `@CurrentUser() user: UserDocument`, calls `ordersService.findAll(user)`.
- `GET /orders/:id`: no decorator; `@CurrentUser() user: UserDocument`, calls `ordersService.findOne(id, user)`.
- `PATCH /orders/:id`: `@Roles(UserRole.Admin)`.
- `DELETE /orders/:id`: `@Roles(UserRole.Admin)`.
- Add `@ApiBearerAuth`/`@ApiCookieAuth` + `@ApiUnauthorizedResponse`/`@ApiForbiddenResponse` on the now-restricted routes, matching `UsersController`/`ProductsController` conventions.

### 6. Contract & docs sync

- `specs/007-order-guest-checkout/contracts/api.yaml` — done (this plan)
- Swagger: `@ApiProperty`/`@ApiPropertyOptional` on all new DTO fields; `security: []` on the two public routes (create, track); bearer/cookie auth + 401/403 responses on the rest (auto-reflected at `/api/docs`, no manual registration per project convention)

### 7. Tests

- `src/orders/orders.service.spec.ts` (new): discount math, discount-too-large rejection, guest missing name/phone rejection, member order linked to `currentUser`, `hash` present on created order, `findAll`/`findOne` ownership filtering (admin vs. member vs. mismatched member → `NotFoundException`), `findByHash` hit/miss
- `test/orders-rbac.e2e-spec.ts` (new): guest 201, guest missing name/phone → 400, member 201 with JWT (ownership from token), track-by-hash 200/404, list/detail 401 unauthenticated, member sees only own orders, member gets 404 on another member's order id, admin sees all, admin PATCH/DELETE succeed, member PATCH/DELETE → 403, discount 400 when too large, two orders → distinct `hash`

### 8. Quality gates

- `npm run build`, `npm run lint`, `npm run test`, `npm run test:e2e`, `npm run test:cov` (≥80% on `orders.service.ts`)

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|---------------------------------------|
| None | — | — |

## Coordination Notes

- **003 (auth)**: Reuses `JwtStrategy`, `RolesGuard`, `@Roles`, `@CurrentUser` as-is; adds one new guard (`OptionalJwtAuthGuard`) alongside the existing `JwtAuthGuard` in `src/auth/guards/` — no changes to feature 003's own files.
- **005 (products)**: `OrdersService.create` still calls `ProductsService.findOne`/`update` for stock decrement — unchanged by this feature.
- **Users**: `usersService.findEntityById` is no longer called from `OrdersService.create` at all — ownership now comes from the already-resolved `@CurrentUser()`, not a body-supplied id needing a lookup.
- **totalAmount semantics change**: any existing client reading `totalAmount` as "pre-discount sum" will now see the post-discount payable amount when `discount > 0`. Documented in data-model.md.
- **Breaking change for existing callers**: `GET /orders`, `GET /orders/:id`, `PATCH /orders/:id`, `DELETE /orders/:id` go from fully public to authenticated/role-restricted. Any existing script or frontend calling these without a JWT will start receiving `401`. This is the explicit intent of the amendment, not an oversight.
- **Pagination**: `GET /orders` remains unbounded (no `page`/`limit`), consistent with its pre-existing behavior; not addressed here since it wasn't requested and the constitution gap pre-dates this feature — flagged for a future feature, not fixed opportunistically in this one (Principle V, scope discipline).

## Next Command

Run **`/speckit-tasks`** to generate the implementation task list, then **`/speckit-implement`**.
