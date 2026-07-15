# Data Model: Product CRUD with Public Catalog

**Feature**: `005-product-crud-rbac` | **Date**: 2026-07-06

## Entity: Product

MongoDB collection via Mongoose `Product` schema (`src/products/entities/product.entity.ts`).

| Field | Type | Required | Unique | Description |
|-------|------|----------|--------|-------------|
| `_id` | ObjectId | auto | yes | Internal identifier; used by orders |
| `name` | string | yes | no | Display name |
| `price` | number | yes | no | Price in VND (integer) |
| `category` | string | yes | no | Catalog grouping |
| `colors` | string[] | yes | no | Available color variants |
| `primaryColor` | string | yes | no | Default/highlight color |
| `image` | string | yes | no | Image URL or path |
| `collar` | enum | yes | no | `regular` \| `polo` |
| `type` | enum | yes | no | `set` \| `jersey` \| `polo-shirt` |
| `isNew` | boolean | no | no | New-arrival flag (default `false`) |
| `stock` | number | yes | no | Inventory count (default `0`) |
| `collectionName` | string | no | no | Name of the product collection/lookbook this item belongs to |
| `collectionImages` | string[] | no | no | Image URLs/paths for the collection (default `[]`) |
| `createdAt` | Date | auto | no | Timestamp |
| `updatedAt` | Date | auto | no | Timestamp |

### Validation rules

- `price`: ≥ 0
- `stock`: integer ≥ 0
- `colors`: non-empty array of strings
- `collar`, `type`: must match enum values
- DTO validation via `class-validator` + global `ValidationPipe`

### Indexes

- None beyond the default `_id` index

---

## Entity: ProductSeedRecord (logical)

Defined in `scripts/data/products.seed.ts` — not persisted separately.

| Field | Maps to Product |
|-------|-----------------|
| `_id` | `_id` (fixed per seed record, used as upsert key) |
| `name` | `name` |
| `price` | `price` |
| `category` | `category` |
| `colors` | `colors` |
| `primaryColor` | `primaryColor` |
| `imagePath` | `image` (prefixed with `UPLOADS_BASE_URL`) |
| `collar` | `collar` |
| `type` | `type` |
| `isNew` | `isNew` |
| `stock` | optional override; default from `PRODUCT_SEED_STOCK` |

---

## Relationships

```text
Product (1) ←── (N) OrderItem.product  [ObjectId ref]
```

- Orders reference products by `_id`
- Deleting a product does not cascade to orders (historical line items may retain ref or fail populate — current behavior: allow delete)

---

## Access control matrix

| Operation | Route | Auth |
|-----------|-------|------|
| List | `GET /products?page=&limit=` | Public — paginated `{ data, meta }` |
| Detail by id | `GET /products/:id` | Public |
| Create | `POST /products` | Admin JWT |
| Update | `PATCH /products/:id` | Admin JWT |
| Delete | `DELETE /products/:id` | Admin JWT |

---

## List query parameters

| Param | Type | Default | Constraints | Description |
|-------|------|---------|-------------|-------------|
| `page` | integer | `1` | ≥ 1 | 1-based page number |
| `limit` | integer | `20` | 1–100 | Items per page |

### Paginated response envelope

| Field | Type | Description |
|-------|------|-------------|
| `data` | `Product[]` | Products for the requested page |
| `meta.page` | number | Current page |
| `meta.limit` | number | Page size |
| `meta.total` | number | Total products in catalog |
| `meta.totalPages` | number | `ceil(total / limit)`; `0` when empty |
