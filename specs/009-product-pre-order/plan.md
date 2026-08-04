# Implementation Plan: Product Pre-Order

**Branch**: `009-product-pre-order` | **Date**: 2026-08-04 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/009-product-pre-order/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command. See `.specify/templates/plan-template.md` for the execution workflow.

## Summary

This plan iteration covers the **foundational slice** of the pre-order feature, scoped per the
`/speckit-plan` invocation to: (1) the `Product` entity gaining pre-order fields, (2) the
create/update product endpoints accepting and validating those fields, and (3) `OrdersService.create`
accepting and correctly recording pre-orders instead of rejecting them for insufficient stock. This
covers spec **User Story 1** (admin enables pre-order) in full and the order-creation half of
**User Story 2** (customer places a pre-order). Fulfillment reconciliation (**User Story 3** — admin
marks pending pre-orders ready/shipped when stock arrives) and customer-facing view/cancel
(**User Story 4**) are intentionally **out of scope for this plan** and will be planned separately once
this foundation lands, per Principle V (Simplicity & Scope Discipline) — the schema additions here are
the minimum needed to not require rework later, without building the reconciliation/cancellation logic
itself ahead of its own spec/tasks pass.

Technical approach: extend the existing `Product` schema with `isPreOrder` / `preOrderAvailableDate`,
validate the pair via service-layer cross-field checks (not pure DTO decorators, because `UpdateProductDto`
is a `PartialType` and validity depends on the merged document, not just the patch body), and extend
`OrderItem` with `isPreOrder` / `preOrderAvailableDate` / `fulfillmentStatus` so `OrdersService.create`
can split a line item across "immediately fulfillable from stock" and "pending pre-order" quantities.

## Technical Context

**Language/Version**: TypeScript 5 (`strictNullChecks`, `noImplicitAny`), Node.js runtime (NestJS 11)

**Primary Dependencies**: NestJS 11 (`@nestjs/mongoose`, `@nestjs/swagger`, `@nestjs/config`), Mongoose,
`class-validator` / `class-transformer`; reuses existing `RedisService` (product cache invalidation) and
`DiscountCodesService` (unaffected)

**Storage**: MongoDB via Mongoose — `products` collection (`Product` schema) and `orders` collection
(`Order.items` sub-document schema, `OrderItem`)

**Testing**: Jest unit tests (`*.service.spec.ts`, rootDir `src`); `npm run test:e2e` for the
create/update product and create-order HTTP flows if their existing e2e suites cover those routes

**Target Platform**: Existing Node.js REST API (`/api` prefix), no new deployment target

**Project Type**: Single NestJS backend service (extends existing `products` and `orders` modules —
no new module)

**Performance Goals**: No regression to constitution's p95 < 200ms target for `POST/PATCH /products`
and `POST /orders`; no new list endpoints introduced, so no new pagination surface

**Constraints**: Must preserve current behavior for non-pre-order products byte-for-byte (stock
enforcement, response shape); new fields must be additive and optional on read so existing API
consumers are unaffected; `ValidationPipe` is `whitelist` + `forbidNonWhitelisted`, so every new field
must be declared on the relevant DTO or requests referencing it are rejected

**Scale/Scope**: Touches `Product` entity + `CreateProductDto`/`UpdateProductDto` + `ProductsController`
create/update handlers + `ProductsService.create`/`update`, and `OrderItem` entity +
`OrdersService.create`. No new endpoints, no new module.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Code Quality | Extends existing controller→service→persistence layering in `products`/`orders`; no new files beyond one small validator helper; DTOs get `class-validator` decorators for the two new fields | PASS |
| II. Testing Standards | New branches in `ProductsService.create`/`update` (cross-field pre-order validation) and `OrdersService.create` (stock-split logic) each need `*.spec.ts` cases for success, failure, and edge cases (partial-stock split, past-date rejection, disabling pre-order) | PASS (planned in Phase 1 test tasks) |
| III. Performance | No new queries per request beyond what `create`/`update`/order-`create` already do; no new list endpoints; existing Redis cache invalidation paths unchanged | PASS |
| IV. Security & Data Integrity | New fields validated via DTOs; `preOrderAvailableDate` future-date check enforced server-side (not just client); stock still never goes negative (`FR-009`); no new auth surface (`Roles(Admin)` already guards product write endpoints) | PASS |
| V. Simplicity & Scope Discipline | Fulfillment reconciliation (US3) and cancellation (US4) explicitly deferred rather than built ahead of their own spec/tasks; `fulfillmentStatus` enum kept to the two values this slice needs (`fulfilled`, `pending`) rather than pre-building future states | PASS |

No violations — Complexity Tracking table not needed.

## Project Structure

### Documentation (this feature)

```text
specs/009-product-pre-order/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
src/
├── common/
│   └── enums/
│       └── order-item-fulfillment-status.enum.ts   # NEW: Fulfilled | Pending
├── products/
│   ├── entities/
│   │   └── product.entity.ts        # MODIFIED: + isPreOrder, preOrderAvailableDate
│   ├── dto/
│   │   ├── create-product.dto.ts    # MODIFIED: + isPreOrder, preOrderAvailableDate
│   │   └── update-product.dto.ts    # unchanged (PartialType of CreateProductDto)
│   ├── products.controller.ts       # unchanged (create/update handlers call service as-is)
│   ├── products.service.ts          # MODIFIED: cross-field pre-order validation in create()/update()
│   └── products.service.spec.ts     # MODIFIED: new test cases
└── orders/
    ├── entities/
    │   └── order.entity.ts          # MODIFIED: OrderItem + isPreOrder, preOrderAvailableDate, fulfillmentStatus
    ├── orders.service.ts            # MODIFIED: create() splits stock-covered vs pre-order quantity
    └── orders.service.spec.ts       # MODIFIED: new test cases

test/
└── *.e2e-spec.ts                    # MODIFIED: extend existing products/orders e2e flows if present
```

**Structure Decision**: Single NestJS backend project (existing layout). No new modules, controllers,
or routes — this slice extends the existing `products` and `orders` feature modules in place, per the
project's established `*.module.ts → *.controller.ts → *.service.ts → entities/` layering.

## Complexity Tracking

> Not applicable — Constitution Check has no violations to justify.
