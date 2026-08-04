---
description: "Task list for Product Pre-Order (009-product-pre-order)"
---

# Tasks: Product Pre-Order

**Input**: Design documents from `/specs/009-product-pre-order/`

**Scope (carried from `plan.md`)**: This task list covers only the slice scoped in `plan.md`'s Summary —
User Story 1 (admin enables pre-order on a product) in full, and the order-creation half of User Story 2
(customer places a pre-order). User Story 3 (admin fulfillment reconciliation) and User Story 4
(customer view/cancel) from `spec.md` are **out of scope** for this task list and will get their own
plan/tasks pass later.

**Round 2 amendments (this `/speckit-tasks` invocation, requested directly — not yet reflected in
`spec.md`/`plan.md`)**:

1. **`Order.address` is a new required field**, unconditionally required for both guest and member
   orders (unlike `name`/`phone`, which are optional at the DTO level and only conditionally required
   for guests). This is a new requirement not present in the original `spec.md` — see Phase 6.
2. **Pre-order stock handling is simplified**: for a product with `isPreOrder: true`, `OrdersService.create`
   now **ignores stock entirely** — no check, no partial decrement, no split into fulfilled/pending
   portions. The full requested quantity becomes a single `pending` line item regardless of current
   stock level. This **supersedes** the split algorithm implemented in Phase 4 (T009) and documented in
   `research.md` Decision 2 / `data-model.md` — see Phase 7. `spec.md`'s Acceptance Scenario 2 and Edge
   Case 5 under User Story 2 (which describe the old split behavior) and `research.md`/`data-model.md`/
   `contracts/orders-api.md` will need a follow-up amendment pass to stop contradicting the implementation
   (tracked as T023 below); this `/speckit-tasks` run only updates tasks, not those upstream docs.

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/products-api.md,
contracts/orders-api.md, quickstart.md

**Constitution**: Tasks MUST comply with `.specify/memory/constitution.md` (tests for new/changed
services, DTO validation on every external input, async I/O, ObjectId validation on route params,
explicit auth requirements, ≥80% statement coverage target on changed `*.service.ts` files, minimal
scope — no unrelated edits).

**Tests**: Constitution requires specs for new/changed service logic, so this list includes test tasks
for both stories: extended `src/products/products.service.spec.ts` and extended
`src/orders/orders.service.spec.ts`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: The enum both schema changes in Phase 2 depend on

- [X] T001 [P] Add `OrderItemFulfillmentStatus` enum (`Fulfilled = 'fulfilled'`, `Pending = 'pending'`) in `src/common/enums/order-item-fulfillment-status.enum.ts`, matching the string-enum style of `src/common/enums/order-status.enum.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Schema fields shared by both user stories — US2's order-creation logic reads
`Product.isPreOrder`/`preOrderAvailableDate` (added here for US1) and writes
`OrderItem.fulfillmentStatus` (needs T001)

**⚠️ CRITICAL**: Complete this phase before either user story below

- [X] T002 Add `isPreOrder` (`@Prop({ default: false }) isPreOrder: boolean`) and `preOrderAvailableDate` (`@Prop() preOrderAvailableDate?: Date`) fields to the `Product` schema in `src/products/entities/product.entity.ts`
- [X] T003 Add `isPreOrder` (`@Prop({ default: false }) isPreOrder: boolean`), `preOrderAvailableDate` (`@Prop() preOrderAvailableDate?: Date`), and `fulfillmentStatus` (`@Prop({ enum: OrderItemFulfillmentStatus, default: OrderItemFulfillmentStatus.Fulfilled }) fulfillmentStatus: OrderItemFulfillmentStatus`) fields to the `OrderItem` schema in `src/orders/entities/order.entity.ts` (depends on T001)

**Checkpoint**: Schemas compile with the new fields; no business logic yet

---

## Phase 3: User Story 1 - Admin enables pre-order on a product (Priority: P1) 🎯 MVP

**Goal**: An admin can create or update a product with `isPreOrder`/`preOrderAvailableDate`, with
server-side validation that a future date is present whenever pre-order is enabled — on both full
payloads (`create`) and partial payloads merged against existing state (`update`)

**Independent Test**: `POST /products` with `isPreOrder: true` + future date → `201`; same with a past
date or no date → `400`; `PATCH` an existing product with only `{"isPreOrder": true}` and no prior date
→ `400`; `PATCH` with `{"isPreOrder": false}` only → `200` (no date required to disable)

### Tests for User Story 1

- [X] T004 [P] [US1] Unit tests in `src/products/products.service.spec.ts`: `create` persists `isPreOrder: true` with a future `preOrderAvailableDate`; `create` throws `BadRequestException` when `isPreOrder: true` and `preOrderAvailableDate` is missing; `create` throws `BadRequestException` when `preOrderAvailableDate` is not strictly in the future; `update` throws `BadRequestException` when the patch sets `isPreOrder: true` and neither the patch nor the existing document has a `preOrderAvailableDate`; `update` throws `BadRequestException` when patching only `preOrderAvailableDate` to a past date on an already-pre-order product; `update` succeeds disabling `isPreOrder` (`{"isPreOrder": false}`) regardless of date state

### Implementation for User Story 1

- [X] T005 [US1] Add `isPreOrder` (`@IsBoolean() @IsOptional()`) and `preOrderAvailableDate` (`@IsDateString() @IsOptional()`) fields to `CreateProductDto` in `src/products/dto/create-product.dto.ts`, with a `@ValidateIf((o) => o.isPreOrder === true)` + custom validator on `preOrderAvailableDate` requiring it to be present and strictly after the current date (covers the full-payload `create` case)
- [X] T006 [US1] In `ProductsService.create` (`src/products/products.service.ts`), keep the DTO-level validation from T005 as the primary guard and persist `isPreOrder`/`preOrderAvailableDate` on the new document (depends on T002, T005)
- [X] T007 [US1] In `ProductsService.update` (`src/products/products.service.ts`), before calling `findByIdAndUpdate`, load the current product, compute the effective `isPreOrder` and `preOrderAvailableDate` by merging the incoming patch onto the existing document's values, and throw `BadRequestException` if the effective `isPreOrder` is `true` and the effective `preOrderAvailableDate` is missing or not strictly in the future — this is the merged-state check DTO decorators can't perform on a `PartialType` patch (depends on T002, T005)

**Checkpoint**: Admin can enable/disable pre-order via `POST`/`PATCH /products` with correct
validation in both full-payload and partial-payload cases; existing non-pre-order product fields and
behavior are unchanged

---

## Phase 4: User Story 2 - Customer places a pre-order (order-creation half) (Priority: P1)

**Goal**: `OrdersService.create` accepts orders for pre-order-enabled products even when requested
quantity exceeds stock, splitting the line item into a stock-covered ("fulfilled") portion and a
pending pre-order portion instead of rejecting for insufficient stock

**Independent Test**: Order a pre-order product with `quantity > stock` (including `stock: 0`) → `201`
with a `pending`, `isPreOrder: true` line item carrying the product's `preOrderAvailableDate`; order a
pre-order product with `quantity` partially covered by stock → `201` with two line items (`fulfilled`
+ `pending`); order a non-pre-order product with `quantity > stock` → unchanged `400 Insufficient stock`

### Tests for User Story 2

- [X] T008 [P] [US2] Unit tests in `src/orders/orders.service.spec.ts`: ordering a pre-order product with `quantity <= stock` produces one `OrderItem` with `fulfillmentStatus: 'fulfilled'`, `isPreOrder: false`, and decrements `product.stock` exactly as today; ordering a pre-order product with `quantity > stock` (including `stock: 0`) is accepted (no `BadRequestException`) and produces one `OrderItem` with `fulfillmentStatus: 'pending'`, `isPreOrder: true`, and `preOrderAvailableDate` equal to the product's; ordering a pre-order product where `quantity` only partially exceeds stock produces **two** `OrderItem`s (one `fulfilled` for the stock-covered quantity, one `pending` for the remainder) and `product.stock` is decremented only by the fulfilled quantity, never below zero; ordering a non-pre-order product with `quantity > stock` still throws `BadRequestException` (regression case for existing behavior); `totalAmount` for a split order equals `requestedQty * product.price` (minus discount if any), matching the pre-split calculation

### Implementation for User Story 2

- [X] T009 [US2] Implement the stock/pre-order split algorithm in `OrdersService.create` (`src/orders/orders.service.ts`): for each requested line item, if `product.isPreOrder` is `false`, keep the existing behavior unchanged (reject with `BadRequestException` when `product.stock < requestedQty`); if `true`, compute `fulfillableQty = Math.min(product.stock, requestedQty)` and `pendingQty = requestedQty - fulfillableQty`, persist the product stock decrement by `fulfillableQty` only (via the existing `productsService.update(product.id, { stock: product.stock - fulfillableQty })` call), and push up to two `OrderItem`s into the `items` array — one with `quantity: fulfillableQty`, `fulfillmentStatus: OrderItemFulfillmentStatus.Fulfilled`, `isPreOrder: false` (only if `fulfillableQty > 0`), one with `quantity: pendingQty`, `fulfillmentStatus: OrderItemFulfillmentStatus.Pending`, `isPreOrder: true`, `preOrderAvailableDate: product.preOrderAvailableDate` (only if `pendingQty > 0`) — both accumulating `unitPrice * quantity` into `lineItemSum` (depends on T003, T007)

**Checkpoint**: Customers can place pre-orders end-to-end at order-creation time; non-pre-order stock
enforcement and pricing/discount logic are unchanged

---

## Phase 5: Polish & Cross-Cutting Concerns

**Purpose**: Verification and documentation cleanup spanning both stories

- [X] T010 [P] Run `npm run lint` and fix any violations introduced by the new fields/branches across `src/products/` and `src/orders/`
- [X] T011 Run `npm run test:cov` and confirm `src/products/products.service.ts` and `src/orders/orders.service.ts` meet the ≥80% statement coverage target on their changed lines
- [ ] T012 Execute `quickstart.md` Scenarios A and B against a local dev database (`npm run start:dev`) to confirm end-to-end behavior for both stories — **skipped**: `.env`'s `MONGODB_URI` points at a remote Atlas cluster, not a local/dev database, and the user chose not to write throwaway test data there; run manually against a safe database when available
- [X] T013 [P] Add `@ApiPropertyOptional` examples for `isPreOrder`/`preOrderAvailableDate` on `CreateProductDto` (`src/products/dto/create-product.dto.ts`) so `/api/docs` documents the new fields (T005 already adds the properties; this task is specifically about Swagger example values matching `contracts/products-api.md`)

---

## Phase 6: Order requires an address (cross-cutting, new requirement)

**Purpose**: Every order (guest or member) must record a delivery address; this is unconditionally
required, unlike the guest-only conditional requirement on `name`/`phone`

**Independent Test**: `POST /orders` without `address` → `400`; with `address` → `201` and the response
order includes the submitted `address`

- [X] T014 [P] Add a required `address` field (`@Prop({ required: true }) address: string;`) to the `Order` schema in `src/orders/entities/order.entity.ts`
- [X] T015 [P] Add a required `address` field (`@IsString() @IsNotEmpty() @MaxLength(500) address: string;`, **no** `@IsOptional()`) to `CreateOrderDto` in `src/orders/dto/create-order.dto.ts`, with an `@ApiProperty` example (e.g. `'123 Main St, Springfield'`)
- [X] T016 Pass `address` from `createOrderDto` through when constructing the new order document in `OrdersService.create` (`src/orders/orders.service.ts`) (depends on T014, T015)
- [X] T017 [P] Update `src/orders/orders.service.spec.ts`: add `address` to the `guestDto` fixture and any other inline `CreateOrderDto` object literals so the file keeps compiling against the now-required field; add a test asserting the constructed order document includes the submitted `address` (depends on T014–T016)
- [X] T018 [P] Update `test/orders-rbac.e2e-spec.ts`: add `address: '1 Test St'` (or similar) to every existing `POST /api/orders` request body that currently expects `201` (there are roughly 15 call sites in this file); add one new test asserting a request omitting `address` is rejected with `400` (depends on T015)

**Checkpoint**: Every order creation path (guest and member) requires and persists an `address`;
existing e2e/unit tests are updated to match and still pass

---

## Phase 7: Pre-order line items ignore stock entirely (amends Phase 4 / US2)

**Purpose**: Replace the Phase 4 stock/pre-order split algorithm with the simpler rule requested in
Round 2 — pre-order products no longer consult `stock` at all when creating an order

**Independent Test**: Order any quantity (less than, equal to, or greater than current stock) of a
pre-order-enabled product → `201`, exactly one `pending`/`isPreOrder: true` line item for the full
requested quantity, and the product's `stock` is left completely untouched by that line item

- [X] T019 [US2] Simplify `OrdersService.create` in `src/orders/orders.service.ts`: remove the `fulfillableQty`/`pendingQty` split introduced in T009; when `product.isPreOrder` is `true`, skip the stock check and skip calling `productsService.update` for that line entirely, and push a single `OrderItem` with `quantity: itemDto.quantity`, `isPreOrder: true`, `fulfillmentStatus: OrderItemFulfillmentStatus.Pending`, `preOrderAvailableDate: product.preOrderAvailableDate`; when `product.isPreOrder` is `false`, keep the existing check-stock-then-decrement-then-push-one-`Fulfilled`-item behavior completely unchanged
- [X] T020 [P] [US2] Update `src/orders/orders.service.spec.ts`: replace the three Phase-4 split-specific tests (`'treats a pre-order product with sufficient stock...'`, `'splits an order into fulfilled and pending...'`, `'computes totalAmount... split'`) with tests asserting that ordering a pre-order product — whether its `stock` is `0`, less than, equal to, or greater than the requested quantity — always produces exactly one `OrderItem` with `fulfillmentStatus: 'pending'`, `isPreOrder: true`, for the full requested quantity; that `mockProductsService.update` is never called for that product; and that `totalAmount` still equals `requestedQty * product.price` (depends on T019)

**Checkpoint**: Pre-order line items never touch `stock`; non-pre-order stock enforcement is unchanged

---

## Phase 8: Polish & Cross-Cutting Concerns (Round 2)

**Purpose**: Verification and documentation cleanup for the Round 2 amendments

- [X] T021 [P] Run `npm run lint` across `src/orders/` and `test/orders-rbac.e2e-spec.ts` and fix any violations
- [X] T022 Run `npm run test:cov` and confirm `src/orders/orders.service.ts` still meets the ≥80% statement coverage target after the T019 simplification
- [X] T023 [P] Update `specs/009-product-pre-order/research.md` (Decision 2), `data-model.md`, and `contracts/orders-api.md` to describe the simplified "pre-order ignores stock" rule instead of the split algorithm, and document the new `Order.address` field; flag to the user that `spec.md`'s Acceptance Scenario 2 / Edge Case 5 under User Story 2 describe the now-superseded split behavior and should be amended via `/speckit-specify` or a manual edit
- [ ] T024 Execute `quickstart.md` Scenario B again (once a safe, non-shared database is available) to confirm the simplified pre-order behavior and the new `address` requirement end-to-end — **skipped for the same reason as T012**: `.env`'s `MONGODB_URI` is still a remote Atlas cluster; the design docs were updated in T023 so this is purely a live-verification gap, not a code gap; run manually against a safe database when available

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup (T001) for the enum used by T003 — BLOCKS both user stories
- **User Story 1 (Phase 3)**: Depends on Foundational (T002) — independently testable/deployable on its own (product create/update only)
- **User Story 2 (Phase 4)**: Depends on Foundational (T002, T003) **and** on User Story 1's service-layer validation (T007) being in place, because `OrdersService.create` trusts `product.isPreOrder`/`preOrderAvailableDate` to already be valid on any product that has them set — it does not re-validate them
- **Polish (Phase 5)**: Depends on both user stories being complete
- **Order Address (Phase 6)**: Independent of Phases 2–5; only needs the base `Order`/`CreateOrderDto` files, which already exist — can start immediately
- **Pre-order stock simplification (Phase 7)**: Depends on Phase 4 (T009) already being in place, since it replaces that logic — do not run Phase 7 before Phase 4 is complete
- **Polish Round 2 (Phase 8)**: Depends on Phases 6 and 7 being complete

### Within Each User Story

- Tests (T004, T008) MUST be written and FAIL before their corresponding implementation tasks
- Schema fields (Phase 2) before DTO/service changes
- DTO changes before service changes that depend on them
- Story complete before moving to the next priority
- Phase 7's test updates (T020) MUST be written/updated alongside T019 since they replace existing passing tests rather than adding new failing ones (the "old" tests already pass against the pre-simplification code, so the meaningful check is that they fail against T019's new behavior until T020 replaces them)

### Parallel Opportunities

- T001 has no dependencies — can start immediately
- T004 (US1 tests) and T008 (US2 tests) touch different files and can be written in parallel once their respective foundational tasks land, though T008's *implementation* (T009) cannot start until T007 (US1) is done
- T010 and T013 in Polish touch different concerns and can run in parallel
- T014/T015 (Phase 6) can run in parallel with each other, and the whole of Phase 6 can run in parallel with Phase 7 (different files: `orders.service.ts`'s `create()` body is touched by both, so T016 and T019 should not run concurrently against the same function — do T016 first, then T019, to avoid merge conflicts in the same method)
- T021 and T023 in Polish Round 2 touch different concerns and can run in parallel

---

## Parallel Example: User Story 1

```bash
# T004 can be written as soon as T002 (schema) lands, in parallel with starting T005:
Task: "Unit tests in src/products/products.service.spec.ts for isPreOrder/preOrderAvailableDate validation"
Task: "Add isPreOrder/preOrderAvailableDate fields + validation to CreateProductDto"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001)
2. Complete Phase 2: Foundational (T002, T003)
3. Complete Phase 3: User Story 1 (T004–T007)
4. **STOP and VALIDATE**: Run `quickstart.md` Scenario A independently — admins can enable/disable
   pre-order on products with correct validation, with no visible customer-facing change yet
5. Deploy/demo if ready (admin tooling only; order-creation behavior is still 100% unchanged at this point)

### Incremental Delivery

1. Setup + Foundational → schemas ready
2. Add User Story 1 → validate via `quickstart.md` Scenario A → deploy/demo (admin-only MVP)
3. Add User Story 2 → validate via `quickstart.md` Scenario B → deploy/demo (customers can now pre-order)
4. Fulfillment reconciliation (spec User Story 3) and cancellation (spec User Story 4) are separate
   future plan/tasks passes, not part of this increment
5. **Round 2**: Add Phase 6 (required `address`) → deploy/demo; then Phase 7 (pre-order ignores stock,
   replacing Phase 4's split) → validate via updated `quickstart.md` Scenario B → deploy/demo

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Verify tests fail before implementing (T004 before T005–T007; T008 before T009)
- Commit after each task or logical group
- Stop at the Phase 3 checkpoint to validate User Story 1 independently before starting User Story 2
- Avoid: vague tasks, same-file conflicts, and re-implementing US3/US4 scope ahead of their own spec/plan
- Phase 7 deletes/replaces logic and tests written in Phase 4 — this is an intentional amendment, not
  scope creep, per the Round 2 instructions at the top of this file
- After Phase 7 lands, `research.md`/`data-model.md`/`contracts/orders-api.md` will describe stale
  behavior until T023 updates them — don't skip T023
