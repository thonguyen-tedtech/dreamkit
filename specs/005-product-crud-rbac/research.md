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

**Decision**: Football-kit catalog fields from business sample: `name`, `price` (VND integer), `category`, `colors[]`, `primaryColor`, `image`, `collar` (`regular`|`polo`), `type` (`set`|`jersey`|`polo-shirt`), `isNew`, `stock`.

**Rationale**: Aligns with `product.example.js` / `scripts/data/products.seed.ts`. Stock retained for orders feature.

**Note**: Mongoose reserves `isNew` on documents — schema uses `suppressReservedKeysWarning: true`.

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
