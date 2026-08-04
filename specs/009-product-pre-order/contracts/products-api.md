# Contract: Product create/update endpoints (changed fields only)

These are existing endpoints (`ProductsController`); this feature adds two optional request fields and
two optional response fields. No new routes, no breaking changes to existing fields.

## `POST /api/products` (admin, unchanged auth: `@Roles(Admin)`)

**Request body additions** (`CreateProductDto`):

| Field | Type | Required | Validation |
|---|---|---|---|
| `isPreOrder` | `boolean` | no | `@IsBoolean() @IsOptional()` |
| `preOrderAvailableDate` | `string` (ISO 8601 date) | conditional | `@IsDateString() @IsOptional()`; service rejects with `400` if `isPreOrder === true` and this is missing or not strictly in the future |

Example:

```json
{
  "name": "Set quần áo bóng đá Concept Da Nang Storm Green",
  "price": 210000,
  "category": "Set quần áo bóng đá",
  "colors": ["green", "black"],
  "primaryColor": "green",
  "image": "/uploads/2025/11/STORM-GREEN-300x300.jpg",
  "type": "set",
  "stock": 0,
  "isPreOrder": true,
  "preOrderAvailableDate": "2026-10-01T00:00:00.000Z"
}
```

**Error response** (new case): `400 Bad Request` —
`"preOrderAvailableDate must be a future date when isPreOrder is true"` (or `"preOrderAvailableDate is required when isPreOrder is true"` if omitted entirely).

**Response** (`201 Created`): existing product shape (spread of `.toObject()` + `images` + `collectionImages`) plus `isPreOrder` and `preOrderAvailableDate` (present/`null` per stored value).

## `PATCH /api/products/:id` (admin, unchanged auth)

**Request body additions** (`UpdateProductDto`, all optional as today):

| Field | Type | Required | Validation |
|---|---|---|---|
| `isPreOrder` | `boolean` | no | `@IsBoolean() @IsOptional()` |
| `preOrderAvailableDate` | `string` (ISO 8601 date) | no | `@IsDateString() @IsOptional()`; service validates the **merged** result (existing document + patch) — see [data-model.md](../data-model.md) |

**Error response** (new case): same `400 Bad Request` messages as create, evaluated against the
merged (existing + patch) state.

**Response** (`200 OK`): unchanged shape, includes the two new fields.

## Unaffected endpoints

- `GET /api/products` / `GET /api/products/:id`: no contract change — new fields simply appear on the
  existing product object (additive; Redis-cached list/detail payloads will include them once
  recomputed, no cache-key change needed).
- `DELETE /api/products/:id`: no contract change in this plan slice. (Spec Edge Case about blocking
  deletion when pending pre-orders exist is FR-015, part of User Story 1/3 boundary — tracked for a
  follow-up task since it depends on querying `Order.items.fulfillmentStatus`, which this slice
  introduces but whose cross-module usage in `remove()` is deferred to keep this pass's diff focused on
  create/update/order-create per the requested scope. Flag for the next planning pass.)
