# Implementation Plan: Discount Code Management

**Branch**: `008-discount-code-management` | **Date**: 2026-07-10 | **Spec**: [spec.md](./spec.md)

**Input**: Admin CRUD for discount/coupon codes (code, percent, description, minOrderTotal, status); shoppers redeem a code at order checkout via a new `discountCode` field on `POST /orders`, which recalculates `totalAmount` when the code is valid.

**Amendment** (2026-07-10, `/speckit-plan` scoping): "In create order flow, user send discount code, system calculate totalAmount if code is valid. Additional, remove field status in createOrderDto." — clarifies the checkout integration (User Story 3) and adds one small unrelated cleanup: `status` is removed from `CreateOrderDto` (R6).

## Summary

New `DiscountCodesModule` (`src/discount-codes/`) provides full admin-only CRUD for `DiscountCode` records (`code`, `percent` 1–100, `description`, `minOrderTotal`, `status`). `OrdersService.create` gains an optional `discountCode` field: when supplied, `DiscountCodesService.resolveForCheckout` validates it's active and the order's line-item total meets `minOrderTotal` (400 otherwise), then its percent is applied to `totalAmount` before any existing flat `discount` (007). The redeemed code and percent are snapshotted onto the order (not a live reference), so later edits/deletion of the `DiscountCode` never change historical orders. `CreateOrderDto.status` is removed — every order now always starts `pending`.

## Technical Context

**Language/Version**: TypeScript 5.x / NestJS 11 / Node.js

**Primary Dependencies**: `@nestjs/mongoose`, `mongoose`, `class-validator` (existing) — no new packages

**Storage**: MongoDB — new `discountcodes` collection; `orders` collection extended with `discountCode`/`discountPercent`

**Testing**: Jest unit (`src/discount-codes/discount-codes.service.spec.ts` new; `src/orders/orders.service.spec.ts` extended) + Jest e2e (`test/discount-codes-rbac.e2e-spec.ts` new; `test/orders-rbac.e2e-spec.ts` extended)

**Target Platform**: REST API under `/api` prefix

**Project Type**: web-service

**Performance Goals**: No change to existing p95 < 200ms target; one extra indexed lookup (`DiscountCode` by normalized `code`) added to `POST /orders` only when `discountCode` is supplied

**Constraints**: `DiscountCode.code` uniqueness is case-insensitive via normalization (R2), not a case-insensitive Mongo collation; `Order.discountCode`/`discountPercent` are a checkout-time snapshot, never re-derived from a live `DiscountCode` reference (R7)

**Scale/Scope**: One new module (`discount-codes/`: entity, DTOs, service, controller) + targeted edits to the existing `orders/` module (entity, `CreateOrderDto`, `OrdersService.create`, `OrdersModule` import)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Reference: `.specify/memory/constitution.md` v1.0.1

- [x] **Code Quality**: NestJS layering (controller → service → Mongoose) for the new module; DTOs use `class-validator` for every field; `PartialType` reused for `UpdateDiscountCodeDto` (matches `UpdateProductDto` convention)
- [x] **Testing**: New `discount-codes.service.spec.ts` (first test file for this service, target ≥80% coverage) + new `discount-codes-rbac.e2e-spec.ts`; `orders.service.spec.ts` (currently 100% coverage) extended to cover the new redemption path, keeping it ≥80%
- [x] **Performance**: Async I/O only; `GET /discount-codes` is paginated from day one (R8) — no new unbounded list; one indexed lookup added to order creation only when a code is supplied
- [x] **Security**: All discount-code CRUD routes admin-only (FR-008); no public code-lookup endpoint (R5, avoids enumeration); `resolveForCheckout` gives the same rejection for "unknown" and "inactive" so a caller can't distinguish them; removing `status` from `CreateOrderDto` closes a pre-existing gap where any caller could set an order's initial status (R6)
- [x] **Simplicity**: No new dependencies; snapshot fields instead of a live reference (R7) avoid populate/orphan-ref complexity; single `resolveForCheckout` method centralizes all checkout validation instead of scattering checks across two services (R4)

**Post-design re-check**: Pass — see [research.md](./research.md) R1–R8 for alternatives rejected on simplicity/security grounds.

## Project Structure

### Documentation (this feature)

```text
specs/008-discount-code-management/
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
├── common/enums/
│   └── discount-code-status.enum.ts    # new — active | inactive
├── discount-codes/                      # new module
│   ├── entities/discount-code.entity.ts
│   ├── dto/create-discount-code.dto.ts
│   ├── dto/update-discount-code.dto.ts  # PartialType(CreateDiscountCodeDto)
│   ├── dto/list-discount-codes-query.dto.ts
│   ├── dto/paginated-discount-codes-response.dto.ts
│   ├── discount-codes.service.ts        # +resolveForCheckout(code, orderTotal)
│   ├── discount-codes.controller.ts     # all routes @Roles(Admin)
│   └── discount-codes.module.ts         # exports DiscountCodesService
└── orders/
    ├── entities/order.entity.ts         # +discountCode?: string, +discountPercent?: number
    ├── dto/create-order.dto.ts          # -status; +discountCode?: string
    ├── orders.service.ts                # create(): resolve + apply percent before flat discount
    └── orders.module.ts                 # +imports DiscountCodesModule

test/
├── discount-codes-rbac.e2e-spec.ts      # new
└── orders-rbac.e2e-spec.ts              # extended
```

**Structure Decision**: New `src/discount-codes/` module, mirroring the existing `products/`/`contacts/` module shape (entity → DTOs → service → controller → module, paginated list). `orders/` gets targeted edits, not a rewrite; `OrdersModule` imports `DiscountCodesModule` the same way it already imports `ProductsModule`.

## Phase 0: Research — Complete

See [research.md](./research.md) — 8 decisions: naming (R1), code normalization (R2), redemption calculation order (R3), single checkout-validation entry point (R4), no public lookup endpoint (R5), `status` removal from `CreateOrderDto` (R6), snapshot vs. live reference (R7), pagination on the new list endpoint (R8).

## Phase 1: Design — Complete

| Artifact | Path | Status |
|----------|------|--------|
| Data model | [data-model.md](./data-model.md) | ✅ |
| API contract | [contracts/api.yaml](./contracts/api.yaml) | ✅ |
| Quickstart | [quickstart.md](./quickstart.md) | ✅ |

## Phase 2: Implementation Outline

### 1. `DiscountCodeStatus` enum (`src/common/enums/discount-code-status.enum.ts`, new)

- `Active = 'active'`, `Inactive = 'inactive'`

### 2. `DiscountCode` schema (`src/discount-codes/entities/discount-code.entity.ts`, new)

- `code: string` — `required: true, unique: true`
- `percent: number` — `required: true`
- `description: string` — `required: true`
- `minOrderTotal: number` — `required: true, default: 0`
- `status: DiscountCodeStatus` — `enum, default: Active`
- `{ timestamps: true }`

### 3. DTOs (`src/discount-codes/dto/`, new)

- `CreateDiscountCodeDto`: `code` (`@IsString @IsNotEmpty @MaxLength(50)`), `percent` (`@IsInt @Min(1) @Max(100)`), `description` (`@IsString @IsNotEmpty @MaxLength(500)`), `minOrderTotal` (`@IsNumber @Min(0)`), `status` (`@IsOptional @IsEnum`)
- `UpdateDiscountCodeDto extends PartialType(CreateDiscountCodeDto)`
- `ListDiscountCodesQueryDto`: `page`/`limit`, copied from `ListProductsQueryDto`'s pattern (own `DEFAULT_DISCOUNT_CODE_PAGE`/`LIMIT`/`MAX_DISCOUNT_CODE_LIMIT` constants)

### 4. `DiscountCodesService` (`src/discount-codes/discount-codes.service.ts`, new)

- `create`: normalize `code` (`.trim().toUpperCase()`), catch duplicate-key on insert → `ConflictException`
- `findAll(query)`: paginated, same shape as `ProductsService.findAll`
- `findOne(id)`: `NotFoundException` if missing
- `update(id, dto)`: normalize `code` if present, check conflict against a *different* id, `NotFoundException`/`ConflictException` as appropriate
- `remove(id)`: `NotFoundException` if missing
- `resolveForCheckout(code, orderTotal)`: normalize, find `{ code, status: Active }`; `BadRequestException` if not found or `orderTotal < minOrderTotal`; returns the document

### 5. `DiscountCodesController` (`src/discount-codes/discount-codes.controller.ts`, new)

- `@Roles(UserRole.Admin)` at the class level (no public routes, per R5); standard 5-route CRUD matching `contracts/api.yaml`; `@ApiBearerAuth`/`@ApiCookieAuth` + 401/403/404/409 responses per route as applicable

### 6. `DiscountCodesModule` (new) — exports `DiscountCodesService`; registered in `AppModule`

### 7. `Order` schema (`src/orders/entities/order.entity.ts`)

- Add `discountCode?: string`, `discountPercent?: number` — both optional, no `required`

### 8. `CreateOrderDto` (`src/orders/dto/create-order.dto.ts`)

- Remove `status` field entirely (R6)
- Add `discountCode?: string` — `@IsOptional() @IsString() @MaxLength(50)`

### 9. `OrdersService.create` (`src/orders/orders.service.ts`)

- Inject `DiscountCodesService`
- After computing `lineItemSum`: if `discountCode` present, call `resolveForCheckout` → compute `percentOffAmount`/`afterPercent` (R3); else `afterPercent = lineItemSum`
- Existing flat-`discount` validation now compares against `afterPercent`, not raw `lineItemSum`
- Pass `discountCode` (normalized, from the resolved document) and `discountPercent` into the new order; drop the `status: createOrderDto.status ?? OrderStatus.PENDING` line entirely (schema default handles it)

### 10. `OrdersModule` — import `DiscountCodesModule`

### 11. Contract & docs sync

- `specs/008-discount-code-management/contracts/api.yaml` — done (this plan)

### 12. Tests

- `src/discount-codes/discount-codes.service.spec.ts` (new): create/duplicate conflict, findAll pagination, findOne 404, update (success, 404, code-conflict), remove (success, 404), `resolveForCheckout` (success, unknown code, inactive code, below minimum)
- `src/orders/orders.service.spec.ts` (extended): valid discountCode reduces totalAmount correctly; invalid/inactive/below-minimum discountCode → 400; discountCode + flat discount combined; no `status` field accepted/read
- `test/discount-codes-rbac.e2e-spec.ts` (new): full CRUD as admin; 401/403 for non-admin; 409 on duplicate/rename-conflict
- `test/orders-rbac.e2e-spec.ts` (extended): end-to-end checkout redemption scenarios from quickstart.md steps 5–8

### 13. Quality gates

- `npm run build`, `npm run lint`, `npm run test`, `npm run test:e2e` (manual, per 007's precedent), `npm run test:cov` (≥80% on both changed/new services)

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|---------------------------------------|
| None | — | — |

## Coordination Notes

- **007 (order guest checkout)**: `OrdersService.create`'s signature and flat-`discount` behavior are extended, not replaced — the R3 calculation order keeps 007's flat-discount semantics intact when no `discountCode` is used. `CreateOrderDto.status` removal is a small unrelated cleanup bundled in at explicit user request (R6), not a reopening of 007's scope.
- **003 (auth)**: Reuses `RolesGuard`/`@Roles`/`JwtAuthGuard` as-is; no new guard needed since every `DiscountCodesController` route is uniformly admin-only (unlike Orders' mixed public/member/admin surface).
- **Breaking change for existing callers**: any client currently sending `status` on `POST /orders` will now get `400` (unknown field, `forbidNonWhitelisted`). This is the explicit intent of R6, not an oversight.

## Next Command

Run **`/speckit-tasks`** to generate the implementation task list, then **`/speckit-implement`**.
