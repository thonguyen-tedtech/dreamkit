# Contract: Order creation endpoint (changed behavior only)

Existing endpoint `POST /api/orders` (`OrdersController` → `OrdersService.create`). `CreateOrderDto`
gains one new required field in Round 2 (`address`); `CreateOrderItemDto` is unchanged (still just
`productId` + `quantity` + `color` + `size`).

## Round 2 request change: `address` is now required

`CreateOrderDto.address` (`string`, required, unconditionally — both guest and member orders) must be
present or the request is rejected with `400 Bad Request` before any item/stock logic runs. See
[data-model.md](../data-model.md#order-srcordersentitiesorderentityts--round-2-addition).

## Behavior change: pre-order line items (Round 2 revision)

| Scenario | Before this feature | After Round 1 | After Round 2 (current) |
|---|---|---|---|
| `product.isPreOrder === false`, `quantity > stock` | `400 Bad Request`: `Insufficient stock for product "<name>"` | Unchanged — still rejected | Unchanged — still rejected |
| `product.isPreOrder === true`, `quantity <= stock` | N/A (field didn't exist) | Accepted; behaves like a normal order (`fulfillmentStatus: 'fulfilled'`) | **Now always accepted as pending regardless of stock** — see below |
| `product.isPreOrder === true`, `quantity > stock` (including `stock === 0`) | Previously rejected as insufficient stock | Accepted; split into up to two line items (fulfilled portion + pending remainder) | Accepted as a **single** `pending` line item for the full quantity; stock is never checked or touched |

**Current rule (Round 2)**: for any product with `isPreOrder === true`, the stock check and the stock
decrement are both skipped entirely, regardless of how much stock is actually available. The full
requested quantity becomes one `OrderItem` with `fulfillmentStatus: 'pending'`, `isPreOrder: true`, and
a snapshotted `preOrderAvailableDate`. This replaces the Round 1 split behavior — see
[research.md Decision 2](../research.md#decision-2-how-order-creation-handles-pre-order-quantity-vs-stock).

Total price calculation, discount-code resolution, and the flat `discount` amount logic in
`OrdersService.create` are unchanged — `unitPrice = product.price` regardless of branch, so
`lineItemSum` is identical to `requestedQty * product.price`.

## Response shape addition (`Order.items[]`)

Each item in the populated order response gains:

```json
{
  "product": { "...": "populated product" },
  "quantity": 3,
  "unitPrice": 210000,
  "color": "green",
  "size": "M",
  "isPreOrder": true,
  "preOrderAvailableDate": "2026-10-01T00:00:00.000Z",
  "fulfillmentStatus": "pending"
}
```

For a fully stock-covered (non-pre-order) item, `isPreOrder: false`, `preOrderAvailableDate` absent, and
`fulfillmentStatus: "fulfilled"` (same as any pre-existing order created before this feature, once the
default backfills on read). The order document itself also now always includes `"address": "..."`.

## Unaffected endpoints

- `GET /api/orders`, `GET /api/orders/:id`, `GET /api/orders/by-hash/:hash`: no contract change beyond
  the new `OrderItem` fields appearing (additive).
- `PATCH /api/orders/:id`: no change in this plan slice. Transitioning a `pending` line item to a
  fulfilled/shipped state (User Story 3) is out of scope here and will need its own endpoint or
  extension to this one in a follow-up plan.
