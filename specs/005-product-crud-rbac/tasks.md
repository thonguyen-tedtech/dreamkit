---
description: "Task list for Product CRUD with Public Catalog (005-product-crud-rbac)"
---

# Tasks: Product CRUD with Public Catalog

**Input**: Design documents from `/specs/005-product-crud-rbac/`

**User scope (from `/speckit-tasks` arguments)**:
- Admin CRUD for products (create, update, delete)
- Public list and product detail APIs (no authentication)
- Seed product file and command for bootstrap catalog

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.yaml, quickstart.md

**Constitution**: Tasks MUST comply with `.specify/memory/constitution.md`
(tests for new services, DTO validation, async I/O, minimal scope).

**Implementation note**: Core product module, RBAC, seed, and smoke e2e were delivered in features 004 (Phases 7–8). This task list verifies 005 spec compliance and closes remaining gaps (unit tests, expanded e2e, doc sync).

**Tests**: Constitution requires `products.service.spec.ts` and expanded e2e for critical endpoints.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Enums, env vars, and module wiring

- [x] T001 [P] Add `ProductCollar` enum in `src/common/enums/product-collar.enum.ts` (`regular`, `polo`)
- [x] T002 [P] Add `ProductType` enum in `src/common/enums/product-type.enum.ts` (`set`, `jersey`, `polo-shirt`)
- [x] T003 [P] Add `UPLOADS_BASE_URL` and `PRODUCT_SEED_STOCK` to `.env.example`
- [x] T004 Verify `ProductsModule` registered in `src/app.module.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Product entity, DTOs, service, and controller skeleton — **BLOCKS all user stories**

**⚠️ CRITICAL**: Complete this phase before user story verification

- [x] T005 Define `Product` schema in `src/products/entities/product.entity.ts` (slug unique, catalog fields, stock, `suppressReservedKeysWarning`)
- [x] T006 [P] Create `CreateProductDto` with class-validator + `@ApiProperty` in `src/products/dto/create-product.dto.ts`
- [x] T007 [P] Create `UpdateProductDto` with partial fields in `src/products/dto/update-product.dto.ts`
- [x] T008 Implement `ProductsService` CRUD + slug conflict (409) in `src/products/products.service.ts`
- [x] T009 Wire `ProductsController` routes in `src/products/products.controller.ts` with `ParseObjectIdPipe` on `:id`

**Checkpoint**: Product module compiles; service methods callable from controller

---

## Phase 3: User Story 1 — Browse Product Catalog (Priority: P1) 🎯 MVP

**Goal**: Anyone can list products and view details by id or slug without authentication

**Independent Test**: `GET /api/products`, `GET /api/products/:id`, `GET /api/products/by-slug/:slug` return 200 with catalog fields; unknown id/slug returns 404 — no auth header required

### Implementation for User Story 1

- [x] T010 [US1] Add `@Public()` on `GET /products` in `src/products/products.controller.ts`
- [x] T011 [US1] Add `@Public()` on `GET /products/by-slug/:slug` before `:id` route in `src/products/products.controller.ts`
- [x] T012 [US1] Add `@Public()` on `GET /products/:id` in `src/products/products.controller.ts`
- [x] T013 [US1] Implement `findAll`, `findOne`, `findBySlug` with `NotFoundException` in `src/products/products.service.ts`
- [x] T014 [P] [US1] Add Swagger `@ApiOperation({ security: [] })` on public GET routes in `src/products/products.controller.ts`

### Tests for User Story 1

- [x] T015 [P] [US1] E2e smoke: `GET /api/products` returns 200 in `test/products-rbac.e2e-spec.ts`
- [x] T016 [P] [US1] E2e: `GET /api/products/by-slug/:slug` returns 200 when product exists in `test/products-rbac.e2e-spec.ts`
- [x] T017 [P] [US1] E2e: `GET /api/products/by-slug/unknown` and invalid id return 404 in `test/products-rbac.e2e-spec.ts`

**Checkpoint**: Public catalog browsable without JWT; 404 for missing products

---

## Phase 4: User Story 2 — Admin Manages Products (Priority: P2)

**Goal**: Admin can create, update, delete products; non-admin and unauthenticated writes rejected

**Independent Test**: Admin login → POST 201 → PATCH 200 → DELETE 204; no token → 401; non-admin → 403; duplicate slug → 409

### Implementation for User Story 2

- [x] T018 [US2] Apply `@Roles(UserRole.Admin)` on POST, PATCH, DELETE in `src/products/products.controller.ts`
- [x] T019 [US2] Add `@ApiBearerAuth` + `@ApiCookieAuth` and 401/403 responses on admin routes in `src/products/products.controller.ts`
- [x] T020 [US2] Implement slug uniqueness check on create/update (409 ConflictException) in `src/products/products.service.ts`
- [x] T021 [US2] Document product POST/PATCH/DELETE auth requirements in `specs/005-product-crud-rbac/contracts/api.yaml`

### Tests for User Story 2

- [x] T022 [P] [US2] E2e: `POST /api/products` without auth returns 401 in `test/products-rbac.e2e-spec.ts`
- [x] T023 [P] [US2] E2e: `POST /api/products` with admin token returns 201 in `test/products-rbac.e2e-spec.ts`
- [x] T024 [P] [US2] E2e: non-admin user receives 403 on POST/PATCH/DELETE in `test/products-rbac.e2e-spec.ts`
- [x] T025 [P] [US2] E2e: duplicate slug on POST returns 409 in `test/products-rbac.e2e-spec.ts`
- [x] T026 [US2] Create `src/products/products.service.spec.ts` — cover create (success, duplicate slug 409), findBySlug (404), update (404, slug conflict), remove (404)

**Checkpoint**: Admin write flow complete; RBAC and conflict errors verified

---

## Phase 5: User Story 3 — Seed Initial Product Catalog (Priority: P3)

**Goal**: Repeatable seed file and command load 16 catalog items; re-run is idempotent by slug

**Independent Test**: `npm run seed:products` twice → stable count, no duplicate slugs; public GET returns seeded values

### Implementation for User Story 3

- [x] T027 [US3] Create seed data array (16 products) in `scripts/data/products.seed.ts` aligned with business catalog
- [x] T028 [US3] Create upsert runner with dotenv + slug key in `scripts/seed-products.ts`
- [x] T029 [US3] Add `seed:products` npm script in `package.json`
- [x] T030 [P] [US3] Map `imagePath` → `UPLOADS_BASE_URL` + path and default stock from `PRODUCT_SEED_STOCK` in `scripts/seed-products.ts`

### Verification for User Story 3

- [x] T031 [US3] Run `npm run seed:products` twice and confirm stable product count (16) with no duplicate slugs
- [x] T032 [P] [US3] Verify public `GET /api/products` returns seeded fields per `specs/005-product-crud-rbac/quickstart.md` scenario 2–3

**Checkpoint**: Seed command idempotent; catalog bootstraps all environments consistently

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Contract alignment, quality gates, and documentation

- [x] T033 [P] Verify live OpenAPI at `/api/docs-json` matches product paths in `specs/005-product-crud-rbac/contracts/api.yaml`
- [x] T034 [P] Confirm `specs/005-product-crud-rbac/quickstart.md` validation scenarios 1–10 pass manually or via e2e
- [x] T035 Run `npm run build`, `npm run lint`, `npm run test`, and `npm run test:e2e`
- [x] T036 [P] Run `npm run test:cov` and confirm `src/products/products.service.ts` statement coverage ≥80%

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — ✅ complete
- **Foundational (Phase 2)**: Depends on Setup — ✅ complete; **BLOCKS** user stories
- **US1 Browse (Phase 3)**: Depends on Phase 2 — implementation ✅; tests T016–T017 remain
- **US2 Admin CRUD (Phase 4)**: Depends on Phase 2 + auth from feature 003 — implementation ✅; tests T024–T026 remain
- **US3 Seed (Phase 5)**: Depends on Phase 2 entity shape — implementation ✅; verification T031–T032 remain
- **Polish (Phase 6)**: Depends on Phases 3–5 verification tasks

### User Story Dependencies

- **US1 (Browse)**: Independent after Foundational — **MVP deliverable**
- **US2 (Admin CRUD)**: Depends on US1 read paths for post-write verification (create → public GET)
- **US3 (Seed)**: Independent of US2 runtime; accelerates US1/US2 testing

### Parallel Opportunities

- T016, T017 parallel (same e2e file, different test cases — can be one PR)
- T024, T025 parallel with T026 (e2e vs unit test files)
- T033, T034, T036 parallel in Polish phase

---

## Parallel Example: User Story 1 Tests

```bash
# After seeding catalog:
Task: "E2e GET by slug 200 in test/products-rbac.e2e-spec.ts"
Task: "E2e GET unknown slug/id 404 in test/products-rbac.e2e-spec.ts"
```

---

## Parallel Example: User Story 2 Tests

```bash
# Different files — run together:
Task: "E2e non-admin 403 in test/products-rbac.e2e-spec.ts"
Task: "E2e duplicate slug 409 in test/products-rbac.e2e-spec.ts"
Task: "Unit tests in src/products/products.service.spec.ts"
```

---

## Implementation Strategy

### MVP First (US1 Public Catalog)

1. Phases 1–2: ✅ complete
2. Phase 3 US1: Verify public GET routes (T016–T017)
3. **STOP and VALIDATE**: `curl http://localhost:8000/api/products` — no auth, full catalog
4. Phase 4: Admin CRUD tests + unit spec (T024–T026)
5. Phase 5–6: Seed verification + quality gates

### Suggested MVP Scope

**Minimum shippable increment**: Phases 1–3 — public list and detail APIs. US2 admin writes already implemented; close T024–T026 before merge. US3 seed already works; T031–T032 are operator verification.

---

## Notes

- Product detail lookup is `_id`-only as of Phase 8; the `by-slug/:slug` route is removed
- Mongoose `isNew` field uses `suppressReservedKeysWarning: true` on schema
- E2e admin test skips gracefully if admin not seeded — ensure `npm run seed:admin` in CI/local setup
- Product delete allowed even if referenced by orders (historical refs retained per spec edge case)
- Pagination/search out of scope per spec — unbounded list acceptable for v1 catalog size

---

## Task Summary

| Phase | Total | Done | Remaining |
|-------|-------|------|-----------|
| Phase 1 Setup | 4 | 4 | 0 |
| Phase 2 Foundational | 5 | 5 | 0 |
| Phase 3 US1 | 8 | 8 | 0 |
| Phase 4 US2 | 9 | 9 | 0 |
| Phase 5 US3 | 6 | 6 | 0 |
| Phase 6 Polish | 4 | 4 | 0 |
| **Total** | **36** | **36** | **0** |

---

## Phase 7: Product List Pagination

**Goal**: Public `GET /products` accepts `page` and `limit` and returns `{ data, meta }`

- [x] T037 [US1] Add `ListProductsQueryDto` with validated `page`/`limit` in `src/products/dto/list-products-query.dto.ts`
- [x] T038 [US1] Implement paginated `findAll` in `src/products/products.service.ts` using `skip`/`limit` + `countDocuments`
- [x] T039 [P] [US1] Wire `@Query()` on `GET /products` and Swagger docs in `src/products/products.controller.ts`
- [x] T040 [P] [US1] Add unit tests in `src/products/products.service.spec.ts` and e2e pagination tests in `test/products-rbac.e2e-spec.ts`
- [x] T041 [P] Update `specs/005-product-crud-rbac/spec.md`, `contracts/api.yaml`, `data-model.md`, and `quickstart.md`
- [x] T042 Run `npm run build`, `npm run lint`, `npm run test`, and `npm run test:e2e`

| Phase 7 Pagination | 6 | 6 | 0 |
| Phase 8 Slug Removal | 10 | 10 | 0 |
| **Grand Total** | **52** | **52** | **0** |

---

## Phase 8: Remove Slug from Product

**Goal**: `slug` is no longer part of the Product entity, API surface, or seed identity. Product detail is looked up by `_id` only; create/update have no uniqueness/conflict check; seed upserts by a fixed per-record `_id`.

**Independent Test**: `GET /api/products/by-slug/:slug` returns 404 route-not-found (route removed); creating two products with identical fields both succeed (no 409); `npm run seed:products` run twice leaves a stable count with no duplicates.

### Implementation for Phase 8

- [X] T043 Remove `slug` field (and its unique index) from `Product` schema in `src/products/entities/product.entity.ts`
- [X] T044 [P] Remove `slug` from `CreateProductDto` in `src/products/dto/create-product.dto.ts`
- [X] T045 [P] Remove `slug` from `UpdateProductDto` in `src/products/dto/update-product.dto.ts` (if not solely derived via `PartialType`)
- [X] T046 Remove `findBySlug` and the slug-uniqueness `ConflictException` check from `src/products/products.service.ts`
- [X] T047 Remove `GET /products/by-slug/:slug` route (and its `@Public()`/Swagger decorators) from `src/products/products.controller.ts`
- [X] T048 [P] Update `src/products/products.service.spec.ts` — drop slug-conflict and `findBySlug` test cases
- [X] T049 [P] Update `test/products-rbac.e2e-spec.ts` — remove by-slug lookup and duplicate-slug 409 e2e cases
- [X] T050 Add a fixed `_id: Types.ObjectId` per record (drop `slug`) in `scripts/data/products.seed.ts` and update the `ProductSeedRecord` interface
- [X] T051 Update `scripts/seed-products.ts` to upsert via `findOneAndUpdate({ _id: record._id }, …, { upsert: true })` instead of `{ slug }`

### Verification for Phase 8

- [X] T052 Run `npm run build`, `npm run lint`, `npm run test` (all pass); `npm run test:e2e` skipped — targets live Atlas cluster, run manually before merge

**Checkpoint**: No `slug` references remain in `src/products/`, `scripts/`, or `test/products-rbac.e2e-spec.ts`; seed re-run is idempotent by `_id`

---

## Parallel Example: Phase 8 Slug Removal

```bash
# Different files — run together:
Task: "Remove slug from CreateProductDto in src/products/dto/create-product.dto.ts"
Task: "Remove slug from UpdateProductDto in src/products/dto/update-product.dto.ts"
Task: "Update unit tests in src/products/products.service.spec.ts"
Task: "Update e2e tests in test/products-rbac.e2e-spec.ts"
```

---

## Phase 9: Catalog Enrichment, Sub-Collection Images & Doc Sync

**Goal**: Capture the ad-hoc changes that landed on `main` without going through `/speckit-specify` — `collar` removal, `type` simplification, per-color image gallery, `videoUrl`, Redis read-path caching, and the `collectionImages` refactor from an embedded `string[]` to a `CollectionImage` sub-collection — and bring `specs/005-product-crud-rbac/*` back in sync with the implementation.

**Independent Test**: `POST /api/products` with `images`/`collectionImages` as `[{ url, color, position }]` returns 201 with both arrays populated from their sub-collections; re-`PATCH` with a new `collectionImages` array fully replaces the old one; `GET /api/products` list responses include `images`/`collectionImages` per product.

### Implementation for Phase 9 (already shipped in code)

- [x] T053 Remove `ProductCollar` enum and `collar` field; simplify `ProductType` to `set` \| `jersey` \| `polo` in `src/common/enums/product-type.enum.ts` and `src/products/entities/product.entity.ts`
- [x] T054 [P] Add `ProductImage` sub-collection (`product`, `url`, `color`, `position`) in `src/products/entities/product-image.entity.ts`, with replace-on-write `images` handling in `src/products/products.service.ts`
- [x] T055 [P] Add `videoUrl` optional field to `Product` in `src/products/entities/product.entity.ts` and `src/products/dto/create-product.dto.ts`
- [x] T056 Add Redis-backed caching (`products:list:*`, `products:images:*`) via `src/redis/redis.service.ts`, wired into `src/products/products.service.ts`, `PRODUCT_CACHE_TTL_SECONDS` in `.env.example`
- [x] T057 Add `CollectionImage` sub-collection (`src/products/entities/collection-image.entity.ts`) and `CollectionImageDto` (`src/products/dto/collection-image.dto.ts`), replacing the embedded `collectionImages: string[]` on `Product`
- [x] T058 Factor shared image/collection-image read-write-cache logic into private helpers (`findRelatedImagesByProduct(s)`, `replaceRelatedImages`) in `src/products/products.service.ts`, parameterized by model + cache-key prefix
- [x] T059 Add `products:collectionImages:<id>` cache key + invalidation in `src/products/products.service.ts`; reassemble `collectionImages` in responses in `src/products/products.controller.ts`
- [x] T060 [P] Update `src/products/products.service.spec.ts` and `test/products-rbac.e2e-spec.ts` for the `collectionImages` object-array shape

### Documentation sync for Phase 9

- [x] T061 [P] Update `specs/005-product-crud-rbac/data-model.md` — drop `collar`, add `ProductImage`/`CollectionImage` entities, caching section, `videoUrl`
- [x] T062 [P] Update `specs/005-product-crud-rbac/contracts/api.yaml` — drop `collar`, fix `type` enum, add `ProductImageDto`/`CollectionImageDto` schemas, `images`/`videoUrl` properties
- [x] T063 [P] Update `specs/005-product-crud-rbac/spec.md` — FR-006, Key Entities, Out of Scope
- [x] T064 [P] Update `specs/005-product-crud-rbac/research.md` — R3 supersession note, R9 (sub-collection decision), R10 (Redis caching decision)
- [x] T065 [P] Update `specs/005-product-crud-rbac/quickstart.md` — drop `collar` from curl payloads, document `images`/`collectionImages` request shape
- [x] T066 [P] Update `specs/005-product-crud-rbac/plan.md` — Technical Context, Project Structure source tree

### Verification for Phase 9

- [x] T067 Run `npm run build`, `npm run lint`, `npm run test` (all pass); `npm run test:e2e` not run — targets the live Atlas cluster, run manually before merge
- [ ] T068 Note: no migration script was written for `Product` documents with data in the old embedded `collectionImages: string[]` field — flagged to the user, not auto-migrated

**Checkpoint**: `specs/005-product-crud-rbac/*` matches `src/products/` and `src/redis/`; image upload is documented as out-of-scope/cross-referenced to `src/uploads/`

---

## Task Summary (updated)

| Phase | Total | Done | Remaining |
|-------|-------|------|-----------|
| Phase 1 Setup | 4 | 4 | 0 |
| Phase 2 Foundational | 5 | 5 | 0 |
| Phase 3 US1 | 8 | 8 | 0 |
| Phase 4 US2 | 9 | 9 | 0 |
| Phase 5 US3 | 6 | 6 | 0 |
| Phase 6 Polish | 4 | 4 | 0 |
| Phase 7 Pagination | 6 | 6 | 0 |
| Phase 8 Slug Removal | 10 | 10 | 0 |
| Phase 9 Catalog Enrichment & Doc Sync | 16 | 15 | 1 |
| **Grand Total** | **68** | **67** | **1** |
