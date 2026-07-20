# Implementation Plan: Product CRUD with Public Catalog

**Branch**: `005-product-crud-rbac` | **Date**: 2026-07-06 | **Spec**: [spec.md](./spec.md)

> Re-synced 2026-07-20 against ad-hoc changes since the original plan: `collar` removed, `type` simplified, `images`/`videoUrl`/Redis caching added, `collectionImages` moved to a separate `CollectionImage` collection, and image upload split out into `src/uploads/` (S3 + local-disk). See `tasks.md` Phase 9.

**Input**: Admin CRUD for products; public list and product detail for everyone; seed product file.

## Summary

Extend the existing **ProductsModule** with **RBAC-split endpoints**: public GET (list, detail by id) and **admin-only** POST/PATCH/DELETE. Catalog schema matches football-kit sample data. Bootstrap via **`scripts/data/products.seed.ts`** and **`npm run seed:products`**.

> **Note**: Most of this feature is already implemented. This plan documents the target architecture and guides `/speckit-tasks` for verification gaps (unit tests, spec sync).

## Technical Context

**Language/Version**: TypeScript 5.x / NestJS 11 / Node.js

**Primary Dependencies**: `@nestjs/mongoose`, `mongoose`, `class-validator`, `ioredis` (list/image caching), existing JWT + `RolesGuard` from feature 003

**Storage**: MongoDB — `products`, `productimages`, `collectionimages` collections; Redis for read-path caching (soft dependency, degrades to uncached on failure)

**Testing**: Jest e2e (`test/products-rbac.e2e-spec.ts`); unit tests for `ProductsService` recommended

**Target Platform**: REST API under `/api` prefix

**Project Type**: web-service

**Performance Goals**: Public list/detail p95 < 200 ms (constitution); paginated list default 20 items, max 100 per page

**Constraints**: Admin-only writes; no secrets in public responses

**Scale/Scope**: Single `ProductsModule`, seed script, OpenAPI contract, e2e tests

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Reference: `.specify/memory/constitution.md` v1.0.1

- [x] **Code Quality**: NestJS layering (controller → service → Mongoose); strict DTOs
- [x] **Testing**: E2e RBAC smoke tests exist; add `products.service.spec.ts` in tasks
- [x] **Performance**: Async I/O; list unbounded OK for current catalog size (pagination follow-up)
- [x] **Security**: Admin RBAC on writes; public reads; validated DTOs
- [x] **Simplicity**: Reuses global guards; no new auth module

**Post-design re-check**: Pass.

## Project Structure

### Documentation (this feature)

```text
specs/005-product-crud-rbac/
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
│   └── product-type.enum.ts       # set | jersey | polo (collar enum removed)
├── redis/
│   ├── redis.module.ts            # @Global
│   └── redis.service.ts           # getJson/setJson/mgetJson/del/deleteByPrefix
├── products/
│   ├── entities/product.entity.ts
│   ├── entities/product-image.entity.ts       # per-color gallery sub-collection
│   ├── entities/collection-image.entity.ts    # collection gallery sub-collection
│   ├── dto/create-product.dto.ts
│   ├── dto/update-product.dto.ts
│   ├── dto/product-image.dto.ts
│   ├── dto/collection-image.dto.ts
│   ├── dto/list-products-query.dto.ts
│   ├── products.controller.ts    # @Public GET; @Roles(Admin) writes
│   ├── products.service.ts
│   └── products.module.ts
├── uploads/                        # separate feature — S3 + local-disk upload, not in this spec's contract
│   ├── s3-upload.service.ts
│   ├── uploads.controller.ts
│   └── uploads.module.ts

scripts/
├── data/products.seed.ts         # 16 catalog items
└── seed-products.ts

test/
└── products-rbac.e2e-spec.ts
```

**Structure Decision**: Extend existing `src/products/` module; seed under `scripts/`.

## Phase 0: Research — Complete

See [research.md](./research.md).

## Phase 1: Design — Complete

| Artifact | Path | Status |
|----------|------|--------|
| Data model | [data-model.md](./data-model.md) | ✅ |
| API contract | [contracts/api.yaml](./contracts/api.yaml) | ✅ |
| Quickstart | [quickstart.md](./quickstart.md) | ✅ |

## Phase 2: Implementation Outline

### 1. Product schema & DTOs ✅ (done)

- Entity fields per data model
- `CreateProductDto` / `UpdateProductDto` with `@ApiProperty` for Swagger

### 2. Controller RBAC ✅ (done)

| Method | Route | Access |
|--------|-------|--------|
| GET | `/products` | `@Public()` |
| GET | `/products/:id` | `@Public()` |
| POST | `/products` | `@Roles(Admin)` |
| PATCH | `/products/:id` | `@Roles(Admin)` |
| DELETE | `/products/:id` | `@Roles(Admin)` |

### 3. Service layer ✅ (done)

- `findOne`, `findAll`, `update`, `remove` — no uniqueness/conflict check

### 4. Seed ✅ (done)

- `scripts/data/products.seed.ts` — 16 products from business sample, each with a fixed `_id`
- `npm run seed:products` — upsert by `_id`
- `.env.example`: `UPLOADS_BASE_URL`, `PRODUCT_SEED_STOCK`

### 5. Tests & validation (tasks)

- E2e RBAC ✅
- Update `products.service.spec.ts` (drop slug conflict/findBySlug cases)
- Run build/lint/e2e

### 6. Documentation sync

- Feature contract in `specs/005-product-crud-rbac/contracts/api.yaml`
- Cross-reference feature 004 Swagger docs

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| None | — | — |

## Coordination Notes

- **003**: Admin JWT + `RolesGuard` required for writes
- **004**: Swagger tags/security on product routes already decorated
- **Orders**: Uses `productId` (ObjectId) and `stock`; delete policy documented in research R7

## Next Command

Run **`/speckit-tasks`** to generate verification/polish tasks, or **`/speckit-implement`** if gaps remain.
