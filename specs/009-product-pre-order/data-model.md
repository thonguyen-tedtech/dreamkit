# Phase 1 Data Model: Product Pre-Order

Scope: fields added to existing `Product` and `OrderItem` schemas. No new collections.

## Product (`src/products/entities/product.entity.ts`)

| Field | Type | Required | Default | Notes |
|---|---|---|---|---|
| `isPreOrder` | `boolean` | no | `false` | Admin-controlled toggle; independent of `stock`. |

**No state machine** — `isPreOrder` is a simple boolean toggle, not a lifecycle field.

## OrderItem (`src/orders/entities/order.entity.ts`, sub-document of `Order.items`)

| Field | Type | Required | Default | Notes |
|---|---|---|---|---|
| `isPreOrder` | `boolean` | no | `false` | Set at order-creation time; a snapshot, never recomputed later even if the product's `isPreOrder` setting changes afterward. |
| `fulfillmentStatus` | `OrderItemFulfillmentStatus` (`'fulfilled' \| 'pending'`) | yes | `'fulfilled'` | `'pending'` for the entire quantity of a pre-order line item (see below, updated in Round 2). Transitions to future states (ready-to-fulfill, shipped) are out of scope for this plan — see [plan.md](./plan.md) Summary. |

**Derived behavior in `OrdersService.create`** (per requested line item, keyed by
`{ product, color, size }`) — **updated in Round 2, supersedes the original split algorithm** (see
[research.md Decision 1](./research.md#decision-1-how-order-creation-handles-pre-order-quantity-vs-stock)):

1. Load the product; let `requestedQty` be the DTO quantity for that line.
2. If `product.isPreOrder === false`: unchanged existing behavior — reject with
   `400 Bad Request` if `product.stock < requestedQty`; otherwise decrement stock by `requestedQty` and
   emit one `OrderItem` with `isPreOrder: false`, `fulfillmentStatus: 'fulfilled'`.
3. If `product.isPreOrder === true`: skip the stock check and skip decrementing `product.stock`
   entirely — emit a single `OrderItem` with `quantity: requestedQty`, `isPreOrder: true`,
   `fulfillmentStatus: 'pending'`, regardless of the product's current `stock` value.

Both branches use `unitPrice = product.price`, so `lineItemSum` accumulation
(`quantity * unitPrice`) is unaffected by which branch was taken.

**No new relationships** — `OrderItem.product` still references `Product` exactly as today.

## Order (`src/orders/entities/order.entity.ts`) — Round 2 addition

| Field | Type | Required | Default | Notes |
|---|---|---|---|---|
| `address` | `string` | **yes**, unconditionally | — | Delivery address. Required for every order — guest and member alike — unlike `name`/`phone`, which are optional at the schema/DTO level and only conditionally required for guests (checked in `OrdersService.create`). See [research.md Decision 3](./research.md#decision-3-round-2-orderaddress-is-unconditionally-required). |

## New Enum: `OrderItemFulfillmentStatus` (`src/common/enums/order-item-fulfillment-status.enum.ts`)

```text
Fulfilled = 'fulfilled'
Pending   = 'pending'
```

Matches the project's existing string-enum convention (`OrderStatus`, `PaymentMethod`,
`ProductType`). Deliberately excludes future states (`ready_to_fulfill`, `shipped`, `cancelled`) that
belong to out-of-scope User Stories 3/4 (see [research.md Decision 2](./research.md#decision-2-new-enum-scope-fulfillmentstatus)).
