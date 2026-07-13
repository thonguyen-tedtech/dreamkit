---
description: "Task list for Discount Code Management (008-discount-code-management)"
---

# Tasks: Discount Code Management

**Input**: Design documents from `/specs/008-discount-code-management/`

**User scope (from `/speckit-tasks` arguments)**:
- Admin CRUD discount code (code, percent, description, minOrderTotal, status)
- Update order create flow: remove `status` from `CreateOrderDto`; calculate `totalAmount` when the shopper sends a valid discount code

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.yaml, quickstart.md

**Constitution**: Tasks MUST comply with `.specify/memory/constitution.md`
(tests for new/changed services, DTO validation, async I/O, pagination on list endpoints, explicit auth requirements, minimal scope).

**Tests**: Constitution requires `src/discount-codes/discount-codes.service.spec.ts` (new) and extended `src/orders/orders.service.spec.ts`, plus `test/discount-codes-rbac.e2e-spec.ts` (new) and extended `test/orders-rbac.e2e-spec.ts`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: The enum every subsequent phase needs

- [X] T001 [P] Add `DiscountCodeStatus` enum (`active`, `inactive`) in `src/common/enums/discount-code-status.enum.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Schema, DTOs, and module wiring shared by every user story

**⚠️ CRITICAL**: Complete this phase before any user story below

- [X] T002 Define `DiscountCode` schema in `src/discount-codes/entities/discount-code.entity.ts` — `code` (required, unique), `percent` (required), `description` (required), `minOrderTotal` (required, default 0), `status` (enum `DiscountCodeStatus`, default `active`), `{ timestamps: true }`
- [X] T003 [P] Create `CreateDiscountCodeDto` in `src/discount-codes/dto/create-discount-code.dto.ts` — `code` (`@IsString @IsNotEmpty @MaxLength(50)`), `percent` (`@IsInt @Min(1) @Max(100)`), `description` (`@IsString @IsNotEmpty @MaxLength(500)`), `minOrderTotal` (`@IsNumber @Min(0)`), `status` (`@IsOptional @IsEnum(DiscountCodeStatus)`)
- [X] T004 [P] Create `UpdateDiscountCodeDto extends PartialType(CreateDiscountCodeDto)` in `src/discount-codes/dto/update-discount-code.dto.ts`
- [X] T005 [P] Create `ListDiscountCodesQueryDto` (`page`/`limit`, default 1/20, max limit 100 — mirror `src/products/dto/list-products-query.dto.ts`) in `src/discount-codes/dto/list-discount-codes-query.dto.ts`
- [X] T006 [P] Create `PaginatedDiscountCodesResponseDto` (mirror `src/products/dto/paginated-products-response.dto.ts`) in `src/discount-codes/dto/paginated-discount-codes-response.dto.ts`
- [X] T007 Create `DiscountCodesModule` in `src/discount-codes/discount-codes.module.ts` (registers the `DiscountCode` schema via `MongooseModule.forFeature`, declares `DiscountCodesService`/`DiscountCodesController`, `exports: [DiscountCodesService]`); register it in `src/app.module.ts`

**Checkpoint**: Module compiles and boots; no business logic yet

---

## Phase 3: User Story 1 - Admin creates a discount code (Priority: P1) 🎯 MVP

**Goal**: An admin can create a discount code with all required fields; duplicate codes are rejected; non-admins are rejected

**Independent Test**: `POST /discount-codes` as admin with a unique code → `201`; same code again → `409`; without auth → `401`; as a member → `403`

### Tests for User Story 1

- [X] T008 [P] [US1] Unit tests in `src/discount-codes/discount-codes.service.spec.ts`: `create` normalizes `code` to uppercase and defaults `status` to `active`; `create` throws `ConflictException` when a normalized-duplicate code already exists (case-insensitive, e.g. `summer10` vs `SUMMER10`)
- [X] T009 [P] [US1] E2e tests in `test/discount-codes-rbac.e2e-spec.ts`: admin `POST /discount-codes` → `201` with normalized `code`; duplicate code → `409`; no auth → `401`; member token → `403`

### Implementation for User Story 1

- [X] T010 [US1] Implement `DiscountCodesService.create` in `src/discount-codes/discount-codes.service.ts` — normalize `code` (`.trim().toUpperCase()`), pre-check for an existing document with that code (`ConflictException` if found, mirroring `UsersService.create`'s email-conflict pattern), then insert
- [X] T011 [US1] Implement `DiscountCodesController` with `@Roles(UserRole.Admin)` at the class level and the `POST /discount-codes` route (`@ApiBearerAuth`/`@ApiCookieAuth`, `@ApiCreatedResponse`, `@ApiUnauthorizedResponse`, `@ApiForbiddenResponse`, `409` conflict response) in `src/discount-codes/discount-codes.controller.ts` (depends on T010)

**Checkpoint**: Admin can create discount codes end-to-end; duplicates and non-admin access are rejected

---

## Phase 4: User Story 2 - Admin views and manages existing discount codes (Priority: P1)

**Goal**: Admin can list, view, update, and delete discount codes; renaming to a colliding code is rejected; non-admins are rejected

**Independent Test**: List returns created codes; detail by id returns full record; updating `percent`/`description`/`minOrderTotal`/`status` persists on next read; deleting removes it from list/detail; every operation rejects non-admin callers

### Tests for User Story 2

- [X] T012 [P] [US2] Unit tests in `src/discount-codes/discount-codes.service.spec.ts`: `findAll` returns paginated `{ data, meta }` with correct defaults (`page=1`, `limit=20`) and computed `totalPages`; `findOne` throws `NotFoundException` for a missing id; `update` succeeds, throws `NotFoundException` for a missing id, and throws `ConflictException` when renaming `code` to one used by a *different* document; `remove` succeeds and throws `NotFoundException` for a missing id
- [X] T013 [P] [US2] E2e tests in `test/discount-codes-rbac.e2e-spec.ts`: admin list/detail/update/delete all succeed and are reflected on the next read; updating one code's `code` to another existing code → `409`; each of list/detail/update/delete → `401` unauthenticated and `403` for a member token

### Implementation for User Story 2

- [X] T014 [US2] Implement `DiscountCodesService.findAll(query)` — paginated `find().sort({ createdAt: -1 }).skip().limit()` + `countDocuments()`, mirroring `ProductsService.findAll` — in `src/discount-codes/discount-codes.service.ts`
- [X] T015 [US2] Implement `DiscountCodesService.findOne(id)` — `NotFoundException` if missing — in `src/discount-codes/discount-codes.service.ts`
- [X] T016 [US2] Implement `DiscountCodesService.update(id, dto)` — normalize `code` if present, conflict-check against any *other* document (`findOne({ code, _id: { $ne: id } })`), `NotFoundException`/`ConflictException` as appropriate — in `src/discount-codes/discount-codes.service.ts` (depends on T015)
- [X] T017 [US2] Implement `DiscountCodesService.remove(id)` — `NotFoundException` if missing — in `src/discount-codes/discount-codes.service.ts`
- [X] T018 [US2] Wire `GET /discount-codes` (paginated, `@Query() query: ListDiscountCodesQueryDto`), `GET /discount-codes/:id`, `PATCH /discount-codes/:id`, `DELETE /discount-codes/:id` — all `@Roles(UserRole.Admin)`, `ParseObjectIdPipe` on `:id`, Swagger 401/403/404/409 responses — in `src/discount-codes/discount-codes.controller.ts` (depends on T014, T015, T016, T017)

**Checkpoint**: Full admin CRUD for discount codes is complete and RBAC-protected

---

## Phase 5: User Story 3 - Discount code is applied to a qualifying order at checkout (Priority: P2)

**Goal**: `POST /orders` accepts an optional `discountCode`; when supplied it must be active and the order must meet its `minOrderTotal`, or the request is rejected; on success the percent-off is applied to `totalAmount` before the existing flat `discount`. `CreateOrderDto.status` is removed — every order starts `pending`.

**Independent Test**: Order with a valid, qualifying `discountCode` → `201`, `totalAmount` reduced by the code's percent, response includes `discountCode`/`discountPercent`; order below the code's `minOrderTotal` → `400`; order with an unknown or inactive code → `400`; a `status` field in the request body → `400` (rejected as an unknown field)

### Tests for User Story 3

- [X] T019 [P] [US3] Unit tests in `src/orders/orders.service.spec.ts`: a valid `discountCode` reduces `totalAmount` by exactly its percent of the line-item sum; a `discountCode` combined with a flat `discount` computes correctly (percent first, then flat, per research.md R3); an unknown code throws `BadRequestException`; an inactive code throws `BadRequestException`; an order total below the code's `minOrderTotal` throws `BadRequestException`; omitting `discountCode` preserves existing (007) behavior unchanged
- [X] T020 [P] [US3] E2e tests in `test/orders-rbac.e2e-spec.ts`: order with a valid qualifying `discountCode` → `201` with reduced `totalAmount` and `discountCode`/`discountPercent` in the response; order below `minOrderTotal` with a code → `400`; order with an unknown code → `400`; order with an inactive code → `400`; `POST /orders` with a `status` field in the body → `400`

### Implementation for User Story 3

- [X] T021 [US3] Implement `DiscountCodesService.resolveForCheckout(code, orderTotal)` in `src/discount-codes/discount-codes.service.ts` — normalize `code`, look up `{ code, status: DiscountCodeStatus.Active }`; `BadRequestException` if no match or `orderTotal < minOrderTotal`; return the matched document (depends on T002)
- [X] T022 [US3] Add `discountCode?: string` and `discountPercent?: number` fields (both optional, no `required`) to the `Order` schema in `src/orders/entities/order.entity.ts`
- [X] T023 [US3] In `src/orders/dto/create-order.dto.ts`: remove the `status` field entirely; add `discountCode?: string` (`@IsOptional() @IsString() @MaxLength(50)`)
- [X] T024 [US3] Inject `DiscountCodesService` into `OrdersService`; in `create()` (`src/orders/orders.service.ts`), after computing `lineItemSum`: if `discountCode` is present, call `resolveForCheckout` and compute `afterPercent = lineItemSum - lineItemSum * (percent / 100)`; validate the existing flat `discount` against `afterPercent` (not the raw `lineItemSum`); set `totalAmount` from the final amount; store the resolved `discountCode`/`discountPercent` on the order; stop reading `createOrderDto.status` (let the schema default apply) (depends on T021, T022, T023)
- [X] T025 [US3] Import `DiscountCodesModule` in `src/orders/orders.module.ts` (depends on T007)

**Checkpoint**: Checkout redemption works end-to-end against a live `DiscountCode`; order creation no longer accepts a caller-supplied `status`

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Contract alignment and quality gates

- [X] T026 [P] Verify live OpenAPI at `/api/docs-json` matches `specs/008-discount-code-management/contracts/api.yaml` — new `DiscountCodes` paths and the updated `POST /orders` request schema (no `status`, new `discountCode`)
- [ ] T027 [P] Run `specs/008-discount-code-management/quickstart.md` validation scenarios 1–10 manually or via e2e — **deferred**: writes real data to the live Atlas cluster in `.env`; user opted to run this manually rather than have the agent do it (same reasoning as T028's `test:e2e`, precedent set in feature 007)
- [X] T028 Run `npm run build`, `npm run lint`, `npm run test`, and `npm run test:e2e` — build/lint/test all pass (58/58); `test:e2e` **intentionally skipped** (boots against the live `MONGODB_URI` Atlas cluster, not a local/throwaway DB — both new/extended e2e spec files are written and type-check cleanly against the whole project; user confirmed running `test:e2e` themselves manually before merge)
- [X] T029 [P] Run `npm run test:cov` and confirm `src/discount-codes/discount-codes.service.ts` and `src/orders/orders.service.ts` statement coverage ≥80% — **100%** statement/branch/function/line coverage on both

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup (T001) — **BLOCKS** all user stories
- **US1 Create (Phase 3)**: Depends on Phase 2 — MVP
- **US2 Manage (Phase 4)**: Depends on Phase 2; independent of US1's tests but shares `discount-codes.service.ts`/`discount-codes.controller.ts`, so implementation tasks are sequenced after US1's within those files
- **US3 Checkout redemption (Phase 5)**: Depends on Phase 2 (schema) and on `DiscountCodesService` existing — specifically needs T002 (schema) before T021 (`resolveForCheckout`); does not require US1/US2's CRUD routes to be wired, only the service module
- **Polish (Phase 6)**: Depends on all desired user stories being complete

### User Story Dependencies

- **US1 (P1)**: No dependency on other stories — MVP deliverable
- **US2 (P1)**: Independent of US1 at the story level (list/detail/update/delete don't require create to have run in the same test), but shares the same service/controller files, so sequenced after US1 in implementation
- **US3 (P2)**: Depends on the `DiscountCode` schema (Phase 2) and `DiscountCodesService.resolveForCheckout` (T021); does not depend on US1/US2's controller routes — a discount code could exist via direct DB seed for US3's own tests, but in practice US1's create endpoint is the natural way to seed one

### Parallel Opportunities

- T003, T004, T005, T006 in Foundational (different files)
- T008, T009 in US1 (unit vs. e2e test files)
- T012, T013 in US2 (unit vs. e2e test files)
- T019, T020 in US3 (unit vs. e2e test files)
- T026, T027, T029 in Polish

---

## Parallel Example: User Story 1 Tests

```bash
# Different files — run together:
Task: "Unit tests for create() normalization/conflict in src/discount-codes/discount-codes.service.spec.ts"
Task: "E2e tests for POST /discount-codes RBAC in test/discount-codes-rbac.e2e-spec.ts"
```

---

## Implementation Strategy

### MVP First (US1 Create)

1. Phase 1–2: Setup + Foundational (enum, schema, DTOs, module wiring)
2. Phase 3 US1: Admin can create discount codes
3. **STOP and VALIDATE**: `curl -X POST /api/discount-codes` as admin → `201`; duplicate → `409`
4. Phase 4 US2: Full admin management (list/detail/update/delete)
5. Phase 5 US3: Checkout redemption + `status` removal from `CreateOrderDto`
6. Phase 6: Contract sync + quality gates

### Suggested MVP Scope

**Minimum shippable increment**: Phases 1–4 (Setup, Foundational, US1, US2) — a complete admin-facing discount code management API, independently valuable even before checkout redemption (US3) ships. US3 is the natural fast-follow that makes the codes actually usable by shoppers.

---

## Notes

- [P] tasks = different files, no dependencies on incomplete tasks
- [Story] label maps task to specific user story for traceability
- `src/discount-codes/discount-codes.service.ts` and `discount-codes.controller.ts` are touched across US1 and US2 — expected for a small single-module feature; sequencing (not parallelism) across those phases prevents conflicting edits
- `src/orders/orders.service.ts`, `create-order.dto.ts`, and `order.entity.ts` (US3) are the same files feature 007 already established — this phase extends them, it does not rewrite them
- Verify tests fail before implementing where a Tests subsection precedes Implementation
- Commit after each task or logical group

---

## Task Summary

| Phase | Total | Story |
|-------|-------|-------|
| Phase 1 Setup | 1 | — |
| Phase 2 Foundational | 6 | — |
| Phase 3 US1 Create | 4 | US1 |
| Phase 4 US2 Manage | 7 | US2 |
| Phase 5 US3 Checkout redemption | 7 | US3 |
| Phase 6 Polish | 4 | — |
| **Total** | **29** | — |
