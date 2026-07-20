# Data Model: Product CRUD with Public Catalog

**Feature**: `005-product-crud-rbac` | **Date**: 2026-07-06 | **Last synced**: 2026-07-20

> **Drift note**: This spec was written before several ad-hoc changes landed
> (`collar` removed, `type` simplified, per-color image gallery, `videoUrl`,
> Redis caching, and the `collectionImages` → separate-collection refactor).
> This document has been re-synced to the current implementation; see
> `tasks.md` Phase 9 for the change log.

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
| `image` | string | yes | no | Primary image URL/path (S3 URL, local `/uploads/...` path, or seed path) |
| `type` | enum | yes | no | `set` \| `jersey` \| `polo` (`src/common/enums/product-type.enum.ts`; `collar` field and `polo-shirt` value were removed) |
| `isNew` | boolean | no | no | New-arrival flag (default `false`) |
| `stock` | number | yes | no | Inventory count (default `0`) |
| `collectionName` | string | no | no | Name of the product collection/lookbook this item belongs to |
| `videoUrl` | string | no | no | Optional product video URL (e.g. YouTube link) |
| `createdAt` | Date | auto | no | Timestamp |
| `updatedAt` | Date | auto | no | Timestamp |

`collectionImages` (and the pre-existing per-color `images`) are **not** embedded fields — see the `ProductImage` / `CollectionImage` entities below.

### Validation rules

- `price`: ≥ 0
- `stock`: integer ≥ 0
- `colors`: non-empty array of strings
- `type`: must match enum values
- DTO validation via `class-validator` + global `ValidationPipe`

### Indexes

- None beyond the default `_id` index

---

## Entity: ProductImage

MongoDB collection via Mongoose `ProductImage` schema (`src/products/entities/product-image.entity.ts`). Per-color image gallery for a product; fully replaces the `images` array sent in create/update DTOs (`ProductImageDto[]`) on every write.

| Field | Type | Required | Description |
|-------|------|----------|--------------|
| `_id` | ObjectId | auto | Internal identifier |
| `product` | ObjectId | yes | Reference to `Product._id` (indexed) |
| `url` | string | yes | Image URL/path |
| `color` | string | yes | Color variant this image represents |
| `position` | number | yes | Display order within the color's gallery (default `0`) |
| `createdAt` / `updatedAt` | Date | auto | Timestamps |

## Entity: CollectionImage

MongoDB collection via Mongoose `CollectionImage` schema (`src/products/entities/collection-image.entity.ts`). Same shape as `ProductImage`, one document per collection/lookbook photo. Introduced 2026-07-20 to replace the earlier embedded `collectionImages: string[]` field on `Product`.

| Field | Type | Required | Description |
|-------|------|----------|--------------|
| `_id` | ObjectId | auto | Internal identifier |
| `product` | ObjectId | yes | Reference to `Product._id` (indexed) |
| `url` | string | yes | Image URL/path |
| `color` | string | yes | Color variant this collection photo represents |
| `position` | number | yes | Display order (default `0`) |
| `createdAt` / `updatedAt` | Date | auto | Timestamps |

Both `images` and `collectionImages` are **replace-on-write**: sending the field on create/update deletes all existing sub-documents for that product and re-inserts the provided array (see `ProductsService.replaceRelatedImages`). Omitting the field leaves existing sub-documents untouched.

---

## Caching

`ProductsService` caches through Redis (`src/redis/redis.service.ts`), controlled by `PRODUCT_CACHE_TTL_SECONDS` (default 300s):

| Cache key | Content | Invalidated on |
|-----------|---------|-----------------|
| `products:list:<page>:<limit>` | Full paginated `Product` list | create, update, remove (prefix delete) |
| `products:images:<productId>` | `ProductImage` docs for one product | update, remove (that product only) |
| `products:collectionImages:<productId>` | `CollectionImage` docs for one product | update, remove (that product only) |

---

## Entity: ProductSeedRecord (logical)

Defined in `scripts/data/products.seed.ts` — not persisted separately. Does not seed `images`, `collectionImages`, `collectionName`, or `videoUrl`.

| Field | Maps to Product |
|-------|-----------------|
| `_id` | `_id` (fixed per seed record, used as upsert key) |
| `name` | `name` |
| `price` | `price` |
| `category` | `category` |
| `colors` | `colors` |
| `primaryColor` | `primaryColor` |
| `imagePath` | `image` (prefixed with `UPLOADS_BASE_URL`) |
| `type` | `type` (`set` \| `jersey` \| `polo`) |
| `isNew` | `isNew` |
| `stock` | optional override; default from `PRODUCT_SEED_STOCK` |

---

## Relationships

```text
Product (1) ←── (N) OrderItem.product     [ObjectId ref]
Product (1) ←── (N) ProductImage.product      [ObjectId ref]
Product (1) ←── (N) CollectionImage.product   [ObjectId ref]
```

- Orders reference products by `_id`
- Deleting a product does not cascade to orders (historical line items may retain ref or fail populate — current behavior: allow delete)
- Deleting a product **does** cascade to `ProductImage` and `CollectionImage` (both `deleteMany({ product: id })` in `ProductsService.remove`)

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
| `data` | `Product[]` | Products for the requested page; each entry has `images` and `collectionImages` stitched in from their sub-collections |
| `meta.page` | number | Current page |
| `meta.limit` | number | Page size |
| `meta.total` | number | Total products in catalog |
| `meta.totalPages` | number | `ceil(total / limit)`; `0` when empty |

Single-product responses (`POST`, `GET /:id`, `PATCH`) are shaped the same way: the raw `Product` document plus `images: ProductImage[]` and `collectionImages: CollectionImage[]`, assembled by `ProductsController` from the sub-collections.
