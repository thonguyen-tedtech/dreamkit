---
description: "Task list for Guest Order Checkout & Order Metadata (007-order-guest-checkout)"
---

# Tasks: Guest Order Checkout & Order Metadata

**Input**: Design documents from `/specs/007-order-guest-checkout/`

**User scope (from `/speckit-tasks` arguments)**:
- Guest: create order and track order using order hash
- Member: create order (JWT-linked) and track via `GET` list order / `GET` order detail
- Admin: update order status and delete order

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.yaml, quickstart.md

**Constitution**: Tasks MUST comply with `.specify/memory/constitution.md`
(tests for new/changed services, DTO validation, async I/O, explicit auth requirements, minimal scope).

**Tests**: Constitution requires `src/orders/orders.service.spec.ts` (new — first unit test file for `OrdersService`) and `test/orders-rbac.e2e-spec.ts` (new) covering the full guest/member/admin surface.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US6)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: The one piece of new auth infrastructure every guest/member story depends on

- [X] T001 [P] Add `OptionalJwtAuthGuard` in `src/auth/guards/optional-jwt-auth.guard.ts` — extends `AuthGuard('jwt')`, overrides `handleRequest(err, user)` to return `user || undefined` instead of throwing, so a request proceeds whether or not a valid JWT is present

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Schema, DTO, and controller/module changes that every user story needs

**⚠️ CRITICAL**: Complete this phase before any user story below

- [X] T002 [P] Update `Order` schema in `src/orders/entities/order.entity.ts`: change `user` to `required: false`; add `hash: string` (`required: true, unique: true, default: () => randomUUID()` from `node:crypto`); add `discount: number` (`default: 0`); add optional `name`, `phone`, `email`, `note` (no `required`)
- [X] T003 [P] Update `CreateOrderDto` in `src/orders/dto/create-order.dto.ts`: remove `userId` entirely; add `discount?: number` (`@IsOptional() @IsNumber() @Min(0)`), `name?: string` (`@IsOptional() @IsString() @MaxLength(100)`), `phone?: string` (`@IsOptional() @IsString() @MaxLength(30)`), `email?: string` (`@IsOptional() @IsEmail()`), `note?: string` (`@IsOptional() @IsString() @MaxLength(2000)`)
- [X] T004 Remove the now-unused `UsersService` constructor dependency from `OrdersService` in `src/orders/orders.service.ts`, and remove the `UsersModule` import/entry from `src/orders/orders.module.ts` (order ownership no longer requires a user lookup — it comes from the already-resolved `@CurrentUser()`)
- [X] T005 Remove the class-level `@Public()` decorator from `OrdersController` in `src/orders/orders.controller.ts` (each route now declares its own auth requirement individually)

**Checkpoint**: Entity and DTO compile; controller has no default auth exemption; module no longer depends on `UsersModule`

---

## Phase 3: User Story 1 - Guest places an order without an account (Priority: P1) 🎯 MVP

**Goal**: A shopper with no JWT can create an order by supplying `name` + `phone`; a shopper with a valid JWT creates an order linked to their account instead, with no guest fields required

**Independent Test**: `POST /orders` with no `Authorization`/cookie and `name`+`phone`+items → `201`, `user: null`; same call with a valid member JWT and no `name`/`phone` → `201`, `user` populated from the token

### Tests for User Story 1

- [X] T006 [P] [US1] Unit tests in `src/orders/orders.service.spec.ts`: `create()` throws `BadRequestException` when no `currentUser` and `name` or `phone` is missing; `create()` succeeds with no `currentUser` when `name`+`phone` present, `order.user` left unset; `create()` succeeds with a `currentUser` and no guest fields, `order.user` set from `currentUser`
- [X] T007 [P] [US1] E2e tests in `test/orders-rbac.e2e-spec.ts`: guest `POST /orders` with `name`+`phone`+items → `201` with `user: null`; guest `POST /orders` missing `phone` → `400`; member `POST /orders` (JWT cookie/header, no guest fields) → `201` with `user` populated

### Implementation for User Story 1

- [X] T008 [US1] Implement `OrdersService.create(createOrderDto, currentUser?: UserDocument)` in `src/orders/orders.service.ts`: if `currentUser` is absent, require `name`+`phone` (`BadRequestException` otherwise) and leave `order.user` unset; if `currentUser` is present, set `order.user = currentUser._id` and skip the guest check; keep existing stock/product-lookup logic unchanged (depends on T002, T003, T004)
- [X] T009 [US1] Wire `POST /orders` in `src/orders/orders.controller.ts`: keep `@Public()`, add `@UseGuards(OptionalJwtAuthGuard)`, inject `@CurrentUser() user?: UserDocument`, call `ordersService.create(dto, user)` (depends on T001, T008)

**Checkpoint**: Guest and member checkout both work end-to-end through the real HTTP pipeline

---

## Phase 4: User Story 2 - Order carries a unique tracking reference (Priority: P1)

**Goal**: Every created order has a non-caller-settable, unique `hash`

**Independent Test**: Create two orders (guest or member) and confirm both have distinct, non-empty `hash` values that were never present in either request body

### Tests for User Story 2

- [X] T010 [P] [US2] Unit test in `src/orders/orders.service.spec.ts`: two orders created back-to-back have distinct, non-empty `hash` values; `hash` is present even though `CreateOrderDto` has no such field

**Checkpoint**: `hash` generation verified — no new implementation needed beyond T002's schema default

---

## Phase 5: User Story 3 - Guest tracks an order by its hash (Priority: P1)

**Goal**: Anyone (no auth) can retrieve a single order by its `hash`

**Independent Test**: Create a guest order, call `GET /orders/track/:hash` with its `hash` and no auth → `200` with the order; call with an unknown `hash` → `404`

### Tests for User Story 3

- [X] T011 [P] [US3] Unit test in `src/orders/orders.service.spec.ts`: `findByHash(hash)` returns the matching order; `findByHash` throws `NotFoundException` for an unknown hash
- [X] T012 [P] [US3] E2e tests in `test/orders-rbac.e2e-spec.ts`: `GET /orders/track/:hash` with no auth → `200` for a known hash (guest and member order alike); unknown hash → `404`

### Implementation for User Story 3

- [X] T013 [US3] Implement `OrdersService.findByHash(hash: string)` in `src/orders/orders.service.ts` — `findOne({ hash })`, `NotFoundException` if absent (depends on T002)
- [X] T014 [US3] Add `GET /orders/track/:hash` route in `src/orders/orders.controller.ts` — `@Public()`, no `ParseObjectIdPipe` (hash is a UUID, not an ObjectId), calls `ordersService.findByHash(hash)` (depends on T013)

**Checkpoint**: Guest journey (Stories 1–3) is complete and independently testable end-to-end

---

## Phase 6: User Story 4 - Member creates orders and views their own order history (Priority: P2)

**Goal**: `GET /orders` and `GET /orders/:id` require authentication; a member sees only their own orders, an admin sees all, and a member requesting another account's order id gets a `404`

**Independent Test**: Log in as two different members, each creates an order; each member's `GET /orders` returns only their own order; each member's `GET /orders/:id` for the other's order returns `404`; both calls with no JWT return `401`

### Tests for User Story 4

- [X] T015 [P] [US4] Unit tests in `src/orders/orders.service.spec.ts`: `findAll(currentUser)` returns all orders for an admin, only own orders for a member; `findOne(id, currentUser)` returns the order for its owner or an admin, throws `NotFoundException` for a non-owner non-admin
- [X] T016 [P] [US4] E2e tests in `test/orders-rbac.e2e-spec.ts`: `GET /orders` / `GET /orders/:id` with no JWT → `401`; member A's list contains only member A's order; member A requesting member B's order id → `404`

### Implementation for User Story 4

- [X] T017 [US4] Implement ownership filtering in `OrdersService.findAll(currentUser: UserDocument)` in `src/orders/orders.service.ts` — filter `{ user: currentUser._id }` unless `currentUser.role === UserRole.Admin`
- [X] T018 [US4] Implement ownership check in `OrdersService.findOne(id, currentUser: UserDocument)` in `src/orders/orders.service.ts` — after fetching by id, throw `NotFoundException` (same as missing id) if not admin and `order.user` doesn't match `currentUser._id`
- [X] T019 [US4] Wire `GET /orders` and `GET /orders/:id` in `src/orders/orders.controller.ts` — remove any remaining public exemption, inject `@CurrentUser() user: UserDocument`, pass to `ordersService.findAll(user)` / `ordersService.findOne(id, user)`; add `@ApiBearerAuth`/`@ApiCookieAuth` + `@ApiUnauthorizedResponse` (depends on T017, T018)

**Checkpoint**: Member self-service order history works; ownership isolation verified across two accounts

---

## Phase 7: User Story 5 - Admin manages order status and deletion (Priority: P2)

**Goal**: Only admins can update an order's status or delete an order

**Independent Test**: Admin `PATCH`/`DELETE` succeed; the same calls from a logged-in member return `403`; unauthenticated calls return `401`

### Tests for User Story 5

- [X] T020 [P] [US5] E2e tests in `test/orders-rbac.e2e-spec.ts`: admin `PATCH /orders/:id` → `200` with updated status; admin `DELETE /orders/:id` → `204` and a subsequent hash/id lookup returns `404`; member `PATCH`/`DELETE` → `403`; unauthenticated `PATCH`/`DELETE` → `401`

### Implementation for User Story 5

- [X] T021 [US5] Add `@Roles(UserRole.Admin)` to `PATCH /orders/:id` and `DELETE /orders/:id` in `src/orders/orders.controller.ts`; add `@ApiBearerAuth`/`@ApiCookieAuth` + `@ApiForbiddenResponse`/`@ApiUnauthorizedResponse` (depends on T019 for consistent controller auth wiring)

**Checkpoint**: Full RBAC surface (guest / member / admin) is enforced across all five order routes

---

## Phase 8: User Story 6 - Discount and note captured on the order (Priority: P3)

**Goal**: An optional flat `discount` reduces `totalAmount`; an optional `note` is stored with no functional effect

**Independent Test**: Create an order with `discount` less than the line-item sum → `totalAmount` reduced accordingly; `discount` greater than the line-item sum → `400`; `note` round-trips unchanged on read

### Tests for User Story 6

- [X] T022 [P] [US6] Unit tests in `src/orders/orders.service.spec.ts`: `discount` reduces `totalAmount` by exactly its value; `discount` greater than the computed line-item sum throws `BadRequestException`; omitted `discount` defaults to `0` with `totalAmount` unaffected; `note` is stored and returned unchanged
- [X] T023 [P] [US6] E2e test in `test/orders-rbac.e2e-spec.ts`: `POST /orders` with `discount` → `201` with `totalAmount` reduced; `discount` exceeding the line-item sum → `400`

### Implementation for User Story 6

- [X] T024 [US6] In `OrdersService.create` (`src/orders/orders.service.ts`), after computing the line-item sum: validate `discount <= lineItemSum` (`BadRequestException` otherwise, matching the existing insufficient-stock error style); set `totalAmount = lineItemSum - (discount ?? 0)`; pass `discount` and `note` through to `new this.orderModel({...})` (depends on T008)

**Checkpoint**: All six user stories independently functional

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Contract alignment, quality gates, and documentation

- [X] T025 [P] Add remaining Swagger decorators in `src/orders/orders.controller.ts` to match `specs/007-order-guest-checkout/contracts/api.yaml` — `security: []` + `@ApiOperation` on the two public routes (create, track-by-hash); `@ApiBearerAuth`/`@ApiCookieAuth` + 401/403 `@Api...Response` on the four authenticated routes
- [X] T026 [P] Verify live OpenAPI at `/api/docs-json` matches `specs/007-order-guest-checkout/contracts/api.yaml` paths and schemas
- [ ] T027 [P] Run `specs/007-order-guest-checkout/quickstart.md` validation scenarios 1–10 manually or via e2e — **deferred**: writes real data to the live Atlas cluster in `.env`; user opted to run this manually rather than have the agent do it (same reasoning as T028's `test:e2e`)
- [X] T028 Run `npm run build`, `npm run lint`, `npm run test`, and `npm run test:e2e` — build/lint/test all pass; `test:e2e` **intentionally skipped** (boots against the live `MONGODB_URI` Atlas cluster, not a local/throwaway DB — user confirmed running it themselves manually before merge, matching the precedent already noted in `specs/005-product-crud-rbac/tasks.md` T052)
- [X] T029 [P] Run `npm run test:cov` and confirm `src/orders/orders.service.ts` statement coverage ≥80% — **100%** statement/branch/function/line coverage achieved

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup (T001 not strictly required by T002–T005, but grouped for guard availability before Phase 3) — **BLOCKS** all user stories
- **US1 Guest checkout (Phase 3)**: Depends on Phase 2 — MVP
- **US2 Tracking reference (Phase 4)**: Depends on Phase 2 (schema default from T002); independently verifiable once any order exists
- **US3 Guest hash tracking (Phase 5)**: Depends on Phase 2; benefits from Phase 3/4 existing but is independently testable once any order (with a hash) exists
- **US4 Member order history (Phase 6)**: Depends on Phase 2; independent of US2/US3
- **US5 Admin RBAC (Phase 7)**: Depends on Phase 2; benefits from T019 (Phase 6) for consistent controller auth decorators but PATCH/DELETE RBAC itself only needs `@Roles`
- **US6 Discount & note (Phase 8)**: Depends on Phase 3's `create()` (T008) being in place — `discount` validation extends the same method
- **Polish (Phase 9)**: Depends on all desired user stories being complete

### User Story Dependencies

- **US1 (P1)**: No dependency on other stories — MVP deliverable
- **US2 (P1)**: Independent of US1 at the story level (any order gets a hash), but has nothing to create without US1/US4 existing
- **US3 (P1)**: Depends on US2's `hash` existing; independent of US4/US5/US6
- **US4 (P2)**: Independent of US2/US3/US6; shares `create()` ownership logic with US1
- **US5 (P2)**: Independent of US1–US4/US6 except for shared controller auth wiring
- **US6 (P3)**: Extends US1's `create()`; independent of US2–US5

### Parallel Opportunities

- T002, T003 in Foundational (different files)
- T006, T007 in US1 (unit vs. e2e test files)
- T011, T012 in US3 (unit vs. e2e test files)
- T015, T016 in US4 (unit vs. e2e test files)
- T022, T023 in US6 (unit vs. e2e test files)
- T025, T026, T027, T029 in Polish

---

## Parallel Example: User Story 1 Tests

```bash
# Different files — run together:
Task: "Unit tests for guest/member create() branching in src/orders/orders.service.spec.ts"
Task: "E2e tests for guest/member POST /orders in test/orders-rbac.e2e-spec.ts"
```

---

## Implementation Strategy

### MVP First (US1 Guest Checkout)

1. Phase 1–2: Setup + Foundational (guard, schema, DTO, module/controller cleanup)
2. Phase 3 US1: Guest and member checkout via a single endpoint
3. **STOP and VALIDATE**: `curl -X POST /api/orders` with `name`+`phone`, no auth → `201`, `user: null`
4. Phase 4–5: Tracking reference + hash-based lookup (completes the guest journey)
5. Phase 6–7: Member order history + admin RBAC
6. Phase 8: Discount/note
7. Phase 9: Contract sync + quality gates

### Suggested MVP Scope

**Minimum shippable increment**: Phases 1–5 (Setup, Foundational, US1–US3) — the full guest journey: checkout without an account, get a tracking reference, look the order up later. US4/US5 (member self-service, admin RBAC) and US6 (discount/note) can ship as fast-follow increments without blocking the guest MVP.

---

## Notes

- [P] tasks = different files, no dependencies on incomplete tasks
- [Story] label maps task to specific user story for traceability
- `test/orders-rbac.e2e-spec.ts` is a new file shared across US1, US3, US4, US5, US6 — name matches the `products-rbac.e2e-spec.ts` / `contacts-rbac.e2e-spec.ts` convention (research.md R10)
- `src/orders/orders.service.ts` and `src/orders/orders.controller.ts` are touched across nearly every phase — expected for a small single-module feature; sequencing (not parallelism) across phases prevents conflicting edits
- Verify tests fail before implementing where a Tests subsection precedes Implementation
- Commit after each task or logical group

---

## Task Summary

| Phase | Total | Story |
|-------|-------|-------|
| Phase 1 Setup | 1 | — |
| Phase 2 Foundational | 4 | — |
| Phase 3 US1 Guest checkout | 4 | US1 |
| Phase 4 US2 Tracking reference | 1 | US2 |
| Phase 5 US3 Guest hash tracking | 4 | US3 |
| Phase 6 US4 Member order history | 5 | US4 |
| Phase 7 US5 Admin RBAC | 2 | US5 |
| Phase 8 US6 Discount & note | 3 | US6 |
| Phase 9 Polish | 5 | — |
| **Total** | **29** | — |
