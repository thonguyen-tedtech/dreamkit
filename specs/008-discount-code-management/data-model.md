# Data Model: Discount Code Management

**Feature**: `008-discount-code-management` | **Date**: 2026-07-10

## Entity: DiscountCode (new)

MongoDB collection via Mongoose `DiscountCode` schema (`src/discount-codes/entities/discount-code.entity.ts`).

| Field | Type | Required | Description |
|-------|------|----------|--------------|
| `_id` | ObjectId | auto | Internal identifier |
| `code` | string | yes | Admin-supplied promo code; normalized to uppercase + trimmed; unique |
| `percent` | number | yes | Percent-off, integer 1–100 inclusive |
| `description` | string | yes | Internal admin-facing note |
| `minOrderTotal` | number | yes | Minimum line-item order total required to redeem; `>= 0` |
| `status` | enum `DiscountCodeStatus` | yes | `active` \| `inactive`; default `active` |
| `createdAt` | Date | auto | — |
| `updatedAt` | Date | auto | — |

### Validation rules (DTO layer — `CreateDiscountCodeDto`)

- `code`: `@IsString() @IsNotEmpty() @MaxLength(50)` — normalized (`.trim().toUpperCase()`) in the service before persisting.
- `percent`: `@IsInt() @Min(1) @Max(100)`.
- `description`: `@IsString() @IsNotEmpty() @MaxLength(500)`.
- `minOrderTotal`: `@IsNumber() @Min(0)`.
- `status`: `@IsOptional() @IsEnum(DiscountCodeStatus)` — defaults to `active` (schema default) when omitted.

`UpdateDiscountCodeDto extends PartialType(CreateDiscountCodeDto)` — same field-level rules, all optional.

### Validation rules (service layer — `DiscountCodesService`)

- `create`: normalize `code`, then insert; a duplicate normalized code throws `ConflictException` (409).
- `update`: if `code` is being changed, normalize and check for a conflict with a *different* document's code before saving; throws `ConflictException` (409) on collision, `NotFoundException` (404) if the id doesn't exist.
- `remove`: `NotFoundException` (404) if the id doesn't exist. Deleting a `DiscountCode` never touches past orders (R7 — orders store a snapshot, not a reference).
- `resolveForCheckout(code, orderTotal)`: normalizes `code`, looks up an **active** match; throws `BadRequestException` (400) if no active code matches that normalized value, or if `orderTotal < minOrderTotal`. Returns the matched document on success. This is the only method `OrdersService` calls — it never queries the `DiscountCode` model directly.

### Indexes

- Unique index on `code` (normalized) — enforces one `DiscountCode` per code, per FR-002/FR-006/SC-004.

---

## Enum: DiscountCodeStatus (new)

`src/common/enums/discount-code-status.enum.ts`

| Value | Meaning |
|-------|---------|
| `active` | Redeemable at checkout, subject to `minOrderTotal` |
| `inactive` | Exists but cannot currently be redeemed |

No further states in this feature (no `expired`/`scheduled` — not requested; spec.md Assumptions explicitly scope out expiry/usage limits).

---

## Entity: Order (existing, extended)

`src/orders/entities/order.entity.ts` — two new fields, both a snapshot of what was redeemed at checkout (R7), not a live reference:

| Field | Type | Required | Description |
|-------|------|----------|--------------|
| `discountCode` | string | no | The normalized code redeemed on this order, if any |
| `discountPercent` | number | no | The percent-off applied at the time of checkout, if a code was redeemed |

**Removed**: `status` is no longer accepted on `CreateOrderDto` (R6) — every order is created as `pending`; the `Order.status` schema field itself is unchanged (still settable via `PATCH /orders/:id`, admin-only).

### `totalAmount` calculation (updated — supersedes 007's single-discount version)

Given `lineItemSum` (sum of `unitPrice * quantity` across items):

1. If `discountCode` is supplied: resolve via `DiscountCodesService.resolveForCheckout(discountCode, lineItemSum)` (400 if invalid/inactive/below minimum) → `percentOffAmount = lineItemSum * (percent / 100)` → `afterPercent = lineItemSum - percentOffAmount`. If no code supplied, `afterPercent = lineItemSum`.
2. If a flat `discount` is also supplied (007 field, unchanged shape): validate `discount <= afterPercent` (400 otherwise) → `totalAmount = afterPercent - discount`. Otherwise `totalAmount = afterPercent`.

### Validation rules (DTO layer — `CreateOrderDto`, changes only)

- `status`: **removed**.
- `discountCode?: string` — `@IsOptional() @IsString() @MaxLength(50)`. Format-only validation; actual validity (exists, active, meets minimum) is checked in `OrdersService.create` via `DiscountCodesService.resolveForCheckout`, not in the DTO — the same reasoning as guest-vs-member requiredness in 007 (research.md R3 there): whether a code is valid depends on live database state, not the shape of the request body.

---

## Relationships

- `Order.discountCode` is a denormalized string snapshot, **not** a Mongoose reference to `DiscountCode` — deliberately, so deleting or editing a `DiscountCode` never changes historical orders (R7).
- No other entity relationships introduced.

---

## Access control matrix

| Operation | Route | Auth |
|-----------|-------|------|
| Create | `POST /discount-codes` | Admin only |
| List | `GET /discount-codes?page=&limit=` | Admin only, paginated |
| Detail | `GET /discount-codes/:id` | Admin only |
| Update | `PATCH /discount-codes/:id` | Admin only |
| Delete | `DELETE /discount-codes/:id` | Admin only |

No public routes on this resource (R5) — redemption is implicit through `POST /orders`.

---

## List query parameters (`GET /discount-codes`)

| Param | Type | Default | Constraints | Description |
|-------|------|---------|-------------|--------------|
| `page` | integer | `1` | ≥ 1 | 1-based page number |
| `limit` | integer | `20` | 1–100 | Items per page |

Response envelope: `{ data: DiscountCode[], meta: { page, limit, total, totalPages } }` — same shape as `ProductsService.findAll` / `ContactsService.findAll`.

---

## Example payloads

### Create discount code (admin)

```json
{
  "code": "summer10",
  "percent": 10,
  "description": "Summer 2026 promo",
  "minOrderTotal": 200000
}
```

Stored `code` becomes `"SUMMER10"`.

### Order create request with a discount code

```json
{
  "name": "Jane Doe",
  "phone": "+1-555-0100",
  "discountCode": "summer10",
  "paymentMethod": "cash",
  "items": [{ "productId": "507f1f77bcf86cd799439011", "quantity": 2, "color": "black", "size": "M" }]
}
```

> `paymentMethod` and per-item `color`/`size` are a later, unplanned extension of the
> `Order`/`OrderItem` entity — see 007-order-guest-checkout/data-model.md for their full
> field definitions.

### Order read response (new fields highlighted)

```json
{
  "_id": "...",
  "hash": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "discountCode": "SUMMER10",
  "discountPercent": 10,
  "discount": 0,
  "totalAmount": 180000,
  "paymentMethod": "cash",
  "isPaid": false,
  "status": "pending",
  "items": [ { "product": { "...": "..." }, "quantity": 2, "unitPrice": 100000, "color": "black", "size": "M" } ]
}
```
