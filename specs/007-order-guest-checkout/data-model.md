# Data Model: Guest Order Checkout & Order Metadata

**Feature**: `007-order-guest-checkout` | **Date**: 2026-07-10

## Entity: Order

MongoDB collection via Mongoose `Order` schema (`src/orders/entities/order.entity.ts`).

| Field | Type | Required | Description |
|-------|------|----------|--------------|
| `_id` | ObjectId | auto | Internal identifier |
| `user` | ObjectId (ref `User`) | **no (changed from yes)** | Linked account, when the order was placed by a logged-in user |
| `items` | `OrderItem[]` | yes | Line items (unchanged) |
| `status` | enum `OrderStatus` | yes | Unchanged; default `pending` |
| `totalAmount` | number | yes | Payable total = line-item sum − `discount` (behavior change, see below) |
| `discount` | number | no | Flat amount subtracted from the line-item sum; default `0` |
| `paymentMethod` | enum `PaymentMethod` (`bank` \| `cash`) | yes | Selected at checkout via `CreateOrderDto`; admin-editable via `PATCH /orders/:id` |
| `isPaid` | boolean | yes | Defaults to `false`; only settable via `PATCH /orders/:id` (admin), never on create |
| `hash` | string | yes | System-generated unique tracking reference (UUID v4); immutable; not caller-settable |
| `name` | string | no | Guest contact name; required at the DTO layer only when `user` is absent |
| `phone` | string | no | Guest contact phone; required at the DTO layer only when `user` is absent |
| `email` | string | no | Guest contact email; always optional |
| `note` | string | no | Free-text note; no functional effect |
| `createdAt` | Date | auto | Unchanged |
| `updatedAt` | Date | auto | Unchanged |

## Entity: OrderItem

Embedded subdocument on `Order.items` (`src/orders/entities/order.entity.ts`).

| Field | Type | Required | Description |
|-------|------|----------|--------------|
| `product` | ObjectId (ref `Product`) | yes | Populated on read |
| `quantity` | number | yes | `>= 1` |
| `unitPrice` | number | yes | Snapshot of `Product.price` at order time |
| `color` | string | yes | Selected variant color; free text, not validated against `Product.colors` |
| `size` | string | yes | Selected variant size; free text (no product-level size catalog exists) |

### Behavior change: `totalAmount`

Previously `totalAmount` was the raw sum of `unitPrice * quantity` across line items. It now represents the **payable amount after discount**: `totalAmount = lineItemSum - discount`. The pre-discount subtotal is derivable as `totalAmount + discount` and is not stored separately (see research.md R2).

### Validation rules (DTO layer — `CreateOrderDto`)

`userId` is **removed** from `CreateOrderDto` — ownership is derived from the JWT (see Ownership resolution below), never from the request body (FR-011).

- `items`: unchanged (`@ArrayMinSize(1)`, nested `CreateOrderItemDto` validation). Each item requires `color` (`@IsString() @MaxLength(50)`) and `size` (`@IsString() @MaxLength(20)`) in addition to `productId`/`quantity`.
- `paymentMethod`: required, `@IsEnum(PaymentMethod)` (`bank` | `cash`).
- `status`: unchanged, optional enum.
- `discount`: optional number, `@IsOptional() @IsNumber() @Min(0)`; service rejects (`400`) if it exceeds the computed line-item sum.
- `name`: `@IsOptional() @IsString() @MaxLength(100)` — shape-validated when present; requiredness is enforced in the service, not here (see below).
- `phone`: `@IsOptional() @IsString() @MaxLength(30)` — same as `name`.
- `email`: `@IsOptional() @IsEmail()` — always optional.
- `note`: `@IsOptional() @IsString() @MaxLength(2000)`.
- `hash`: **not present on the DTO** — caller cannot set it; server-generated only.

### Validation rules (service layer — `OrdersService.create`)

- Receives the resolved authenticated user (or `undefined`) alongside the DTO.
- If no authenticated user: `name` and `phone` must both be present, else `400 BadRequestException` (FR-003). This check happens here, not via a DTO decorator, because "is this a guest order" is a property of the request's auth state, not of the DTO body — see research.md R3.
- `order.user` is set to the authenticated user's id when present; otherwise left unset.

### Validation rules (schema layer)

- `user`: `required: false` (changed from `true`); `ref: 'User'`.
- `hash`: `required: true, unique: true`, `default: () => randomUUID()` (from `node:crypto`).
- `discount`: `default: 0`.
- `paymentMethod`: `enum: PaymentMethod, required: true`.
- `isPaid`: `default: false`.
- `name`, `phone`, `email`, `note`: no `required` — schema stays permissive; the guest-vs-account-linked requiredness rule lives in `OrdersService.create` (research.md R5), not the schema or the DTO.
- `OrderItem.color`, `OrderItem.size`: `required: true` on the embedded subdocument schema.

### Indexes

- Unique index on `hash` (enforces FR-005 tracking-reference uniqueness).

---

## Relationships

- `Order.user` → `User` (optional now; unchanged reference semantics when present).
- `Order.items[].product` → `Product` (unchanged).

No new entities are introduced; this feature only extends the existing `Order` entity.

---

## Access control matrix

**Changed** (2026-07-10 amendment) — order routes are no longer uniformly public. See research.md R7–R9 for the mechanism.

| Operation | Route | Auth | Notes |
|-----------|-------|------|-------|
| Create | `POST /orders` | Public, optional JWT | Guest (no JWT): `name`+`phone` required, order unlinked. Member (valid JWT): order linked to the authenticated user; any `userId` in the body is ignored (FR-011). |
| Track by hash | `GET /orders/track/:hash` | Public | New route. Returns the order matching `hash`, or `404`. Works for guest and account-linked orders alike. |
| List | `GET /orders` | JWT required | Member: only their own orders. Admin: all orders. `401` with no JWT. |
| Detail | `GET /orders/:id` | JWT required | Member: only their own order, `404` if the id belongs to someone else. Admin: any order. `401` with no JWT. |
| Update | `PATCH /orders/:id` | JWT + `Admin` role | `403` for a non-admin member, `401` unauthenticated. |
| Delete | `DELETE /orders/:id` | JWT + `Admin` role | `403` for a non-admin member, `401` unauthenticated. |

### Ownership resolution on create

- If the request carries a valid JWT (via `OptionalJwtAuthGuard`), `order.user` = the authenticated user's id, and `name`/`phone` remain optional.
- If no JWT is present, `order.user` is left unset (guest order), and `name`+`phone` are required (`400` otherwise).
- `CreateOrderDto` has no `userId` field — there is nothing in the body for a caller to spoof.

---

## Example payloads

### Guest order create request

```json
{
  "name": "Jane Doe",
  "phone": "+1-555-0100",
  "email": "jane.doe@example.com",
  "note": "Leave at front desk",
  "discount": 20000,
  "paymentMethod": "cash",
  "items": [{ "productId": "507f1f77bcf86cd799439011", "quantity": 2, "color": "black", "size": "M" }]
}
```

### Account-linked order create request (ownership comes from the `Authorization`/cookie JWT, not the body)

```json
{
  "paymentMethod": "bank",
  "items": [{ "productId": "507f1f77bcf86cd799439011", "quantity": 1, "color": "black", "size": "M" }]
}
```

### Order read response (new fields highlighted)

```json
{
  "_id": "...",
  "user": null,
  "hash": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "name": "Jane Doe",
  "phone": "+1-555-0100",
  "email": "jane.doe@example.com",
  "note": "Leave at front desk",
  "discount": 20000,
  "totalAmount": 130000,
  "paymentMethod": "cash",
  "isPaid": false,
  "items": [ { "product": { "...": "..." }, "quantity": 2, "unitPrice": 75000, "color": "black", "size": "M" } ],
  "status": "pending",
  "createdAt": "...",
  "updatedAt": "..."
}
```
