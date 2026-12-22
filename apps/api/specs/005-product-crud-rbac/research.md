# Research: Product CRUD with Public Catalog

**Feature**: `005-product-crud-rbac` | **Date**: 2026-07-06

## R1: Public read vs admin write split

**Decision**: Method-level access control — `@Public()` on GET routes; `@Roles(UserRole.Admin)` on POST, PATCH, DELETE.

**Rationale**: Matches spec FR-001–FR-003 and mirrors `UsersController` pattern from feature 003. Global `JwtAuthGuard` + `RolesGuard` already registered in `AppModule`.

**Alternatives considered**:
| Alternative | Rejected because |
|-------------|------------------|
| Class-level `@Public()` on ProductsController | Would expose writes |
| Separate admin `/admin/products` routes | Duplicates catalog; unnecessary scope |

---

## R2: Product identifier strategy

**Decision**: Single lookup — MongoDB `_id` for internal/order references and public detail lookups.

**Rationale**: Orders use ObjectId (`productId` in CreateOrderItemDto). No separate storefront-friendly identifier is maintained.

**Routes**:
- `GET /api/products` — list (public)
- `GET /api/products/:id` — detail by ObjectId (public)

---

## R3: Product catalog schema

**Decision**: Football-kit catalog fields from business sample: `name`, `price` (VND integer), `category`, `colors[]`, `primaryColor`, `image`, `type` (`set`|`jersey`|`polo`), `isNew`, `stock`.

**Rationale**: Aligns with `product.example.js` / `scripts/data/products.seed.ts`. Stock retained for orders feature.

**Note**: Mongoose reserves `isNew` on documents — schema uses `suppressReservedKeysWarning: true`.

**Superseded (2026-07-17/2026-07-20)**: The original `collar` (`regular`|`polo`) field was dropped and folded into `type`, which changed from `set`|`jersey`|`polo-shirt` to `set`|`jersey`|`polo`. See R9 for the fields added since (`images`, `videoUrl`, `collectionName`/`collectionImages`) and their storage model.

---

## R4: Seed strategy

**Decision**:
- Data file: `scripts/data/products.seed.ts` (16 products, each with a fixed `_id`)
- Runner: `scripts/seed-products.ts` with `findOneAndUpdate({ _id }, …, { upsert: true })`
- npm script: `npm run seed:products`
- Env: `UPLOADS_BASE_URL` (default `/uploads`), `PRODUCT_SEED_STOCK` (default `50`)

**Rationale**: Idempotent bootstrap; fixed `_id` per seed record is the natural upsert key per FR-008/FR-009 now that slug is removed.

---

## R5: Error handling

**Decision**:
| Case | Status |
|------|--------|
| No JWT on write | 401 (JwtAuthGuard) |
| Non-admin JWT on write | 403 (RolesGuard) |
| Unknown id | 404 |

---

## R6: Testing strategy

**Decision**:
- E2e: `test/products-rbac.e2e-spec.ts` — public GET, unauthenticated POST 401, admin POST 201
- Unit: `products.service.spec.ts` covers CRUD + not-found cases
- Manual: quickstart curl flow

---

## R7: Implementation status (pre-plan)

**Decision**: Core feature **already implemented** in codebase prior to this spec. Plan/tasks focus on verification, spec alignment, and optional polish (unit tests, pagination).

**Existing artifacts**:
- `src/products/` module with RBAC controller
- `scripts/data/products.seed.ts`, `npm run seed:products`
- Swagger decorators (feature 004)
- E2e smoke tests

---

## R8: Product list pagination

**Decision**: Offset pagination via query params `page` (default 1) and `limit` (default 20, max 100). Response envelope `{ data: Product[], meta: { page, limit, total, totalPages } }`.

**Rationale**: Simple, stateless, sufficient for current catalog size; aligns with constitution performance guidance (bounded page size).

**Alternatives considered**:
| Alternative | Rejected because |
|-------------|------------------|
| Cursor-based pagination | Overkill for v1 catalog; no high-churn feed |
| Unbounded list | Poor performance as catalog grows |

---

## R9: Image galleries as sub-collections, not embedded arrays

**Decision**: Per-color images (`images`) and, as of 2026-07-20, collection/lookbook images (`collectionImages`) are stored as their own Mongoose collections (`ProductImage`, `CollectionImage` — both `{ product: ObjectId ref, url, color, position }`), not embedded arrays on `Product`. Both are **replace-on-write**: sending the field on create/update `deleteMany`s the product's existing sub-documents and `insertMany`s the new set; omitting the field leaves existing sub-documents untouched.

**Rationale**: `collectionImages` originally shipped (2026-07-15) as an embedded `string[]` with no color/position semantics. Refactored to mirror the already-proven `ProductImage` pattern once collection photos needed the same per-color grouping and explicit ordering — reusing an established pattern beat inventing a second, different shape for conceptually identical data. `ProductsService` factors the read/write/cache logic for both into shared private helpers (`findRelatedImagesByProduct(s)`, `replaceRelatedImages`) parameterized by model + cache-key prefix, since the two entities are structurally identical.

**Alternatives considered**:
| Alternative | Rejected because |
|-------------|------------------|
| Keep `collectionImages` as embedded `string[]` | No way to associate a collection photo with a color or control display order |
| One combined `ProductImage` collection with a `kind: 'gallery' \| 'collection'` discriminator | Two separate models keep queries simple and match the "one route family, one purpose" pattern already used for `images`; discriminated queries would need an extra filter on every call |

**Consequence**: `collectionImages` on a `Product` document itself no longer exists — it's assembled into API responses by `ProductsController` (`withImages` for single-product routes, batched `findCollectionImagesByProducts` for list), same as `images` already was. Any `Product` documents with data in the old embedded field are not automatically migrated.

---

## R10: Redis caching for product reads

**Decision**: `ProductsService` caches paginated list results (`products:list:<page>:<limit>`) and per-product image/collection-image lookups (`products:images:<id>`, `products:collectionImages:<id>`) through `RedisService` (`ioredis`), TTL from `PRODUCT_CACHE_TTL_SECONDS` (default 300s). Writes invalidate the list-cache prefix entirely and the specific product's image/collection-image keys.

**Rationale**: Public list/detail reads are the highest-traffic paths (constitution p95 < 200ms target); caching avoids repeated `find()` + `countDocuments()` round-trips for a catalog that changes far less often than it's read.

**Consequence**: Redis is a soft dependency — `RedisService` swallows connection errors and falls through to Mongo on cache misses/failures (see `src/redis/redis.service.ts`), so the feature degrades to uncached behavior rather than failing hard if Redis is unavailable.
