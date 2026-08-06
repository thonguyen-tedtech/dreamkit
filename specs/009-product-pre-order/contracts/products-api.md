# Contract: Product create/update endpoints (changed fields only)

These are existing endpoints (`ProductsController`); this feature adds one optional request field and
one optional response field. No new routes, no breaking changes to existing fields.

## `POST /api/products` (admin, unchanged auth: `@Roles(Admin)`)

**Request body additions** (`CreateProductDto`):

| Field | Type | Required | Validation |
|---|---|---|---|
| `isPreOrder` | `boolean` | no | `@IsBoolean() @IsOptional()` |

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
  "isPreOrder": true
}
```

**Response** (`201 Created`): existing product shape (spread of `.toObject()` + `images` + `collectionImages`) plus `isPreOrder`.

## `PATCH /api/products/:id` (admin, unchanged auth)

**Request body additions** (`UpdateProductDto`, all optional as today):

| Field | Type | Required | Validation |
|---|---|---|---|
| `isPreOrder` | `boolean` | no | `@IsBoolean() @IsOptional()` |

**Response** (`200 OK`): unchanged shape, includes the new field.

## Unaffected endpoints

- `GET /api/products` / `GET /api/products/:id`: no contract change — new field simply appears on the
  existing product object (additive; Redis-cached list/detail payloads will include it once
  recomputed, no cache-key change needed).
- `DELETE /api/products/:id`: no contract change in this plan slice. (Spec Edge Case about blocking
  deletion when pending pre-orders exist is FR-015, part of User Story 1/3 boundary — tracked for a
  follow-up task since it depends on querying `Order.items.fulfillmentStatus`, which this slice
  introduces but whose cross-module usage in `remove()` is deferred to keep this pass's diff focused on
  create/update/order-create per the requested scope. Flag for the next planning pass.)
