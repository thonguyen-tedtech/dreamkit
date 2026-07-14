# Quickstart: Guest Order Checkout & Order Metadata

**Feature**: `007-order-guest-checkout`

## Prerequisites

- Node.js 18+, MongoDB running
- Feature 005 (products) seeded — need at least one product id
- Feature 003 (auth) — need an admin account and at least one non-admin (member) account
- `npm install`

## Setup

```bash
npm run seed:admin
npm run seed:products
npm run start:dev
```

**Expected**: API listens on port 8000. Note a seeded product's `_id` from `GET /api/products`.

## Validation scenarios

Reference: [contracts/api.yaml](./contracts/api.yaml), [data-model.md](./data-model.md)

### 1. Quality gates

```bash
npm run build
npm run lint
npm run test
npm run test:e2e
```

**Expected**: All pass, including `src/orders/orders.service.spec.ts` and `test/orders-rbac.e2e-spec.ts`.

### 2. Guest checkout succeeds without a JWT

```bash
curl -s -X POST http://localhost:8000/api/orders \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Jane Doe\",\"phone\":\"+1-555-0100\",\"email\":\"jane.doe@example.com\",\"note\":\"Leave at front desk\",\"paymentMethod\":\"cash\",\"items\":[{\"productId\":\"<PRODUCT_ID>\",\"quantity\":1,\"color\":\"black\",\"size\":\"M\"}]}"
```

**Expected**: `201`. Response includes `user: null`, a non-empty `hash` (UUID), the submitted `name`/`phone`/`email`/`note`, `paymentMethod: "cash"`, and `isPaid: false`. Save the `hash` for step 6.

### 3. Guest checkout rejected without name/phone

```bash
curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:8000/api/orders \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"jane.doe@example.com\",\"paymentMethod\":\"cash\",\"items\":[{\"productId\":\"<PRODUCT_ID>\",\"quantity\":1,\"color\":\"black\",\"size\":\"M\"}]}"
```

**Expected**: `400` (missing `name` and `phone`, both required when no JWT is present).

### 4. Member checkout — ownership comes from the JWT, not the body

```bash
curl -s -c cookies.txt -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"<MEMBER_EMAIL>\",\"password\":\"<MEMBER_PASSWORD>\"}"

curl -s -b cookies.txt -X POST http://localhost:8000/api/orders \
  -H "Content-Type: application/json" \
  -d "{\"paymentMethod\":\"bank\",\"items\":[{\"productId\":\"<PRODUCT_ID>\",\"quantity\":1,\"color\":\"black\",\"size\":\"M\"}]}"
```

**Expected**: `201`; response `user` is populated with the logged-in member's account — no `name`/`phone`/`email` required, and there is no `userId` field to supply in the body at all.

### 5. Discount reduces the payable total, and rejects when too large

```bash
curl -s -X POST http://localhost:8000/api/orders \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Jane Doe\",\"phone\":\"+1-555-0100\",\"discount\":10000,\"paymentMethod\":\"cash\",\"items\":[{\"productId\":\"<PRODUCT_ID>\",\"quantity\":1,\"color\":\"black\",\"size\":\"M\"}]}"

curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:8000/api/orders \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Jane Doe\",\"phone\":\"+1-555-0100\",\"discount\":999999999,\"paymentMethod\":\"cash\",\"items\":[{\"productId\":\"<PRODUCT_ID>\",\"quantity\":1,\"color\":\"black\",\"size\":\"M\"}]}"
```

**Expected**: First call `201` with `totalAmount` reduced by `10000`; second call `400`.

### 6. Guest tracks their order by hash (no auth)

```bash
curl -s http://localhost:8000/api/orders/track/<HASH_FROM_STEP_2>
curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/api/orders/track/00000000-0000-4000-8000-000000000000
```

**Expected**: First call `200` with the full order; second call (unknown hash) `404`.

### 7. List/detail require auth; member sees only their own orders

```bash
curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/api/orders
curl -s -b cookies.txt http://localhost:8000/api/orders
curl -s -o /dev/null -w "%{http_code}" -b cookies.txt http://localhost:8000/api/orders/<GUEST_ORDER_ID_FROM_STEP_2>
```

**Expected**: First call (no auth) `401`. Second call `200` with only the member's own order(s) from step 4 — the guest order from step 2 does not appear. Third call `404` (the guest order exists but isn't this member's).

### 8. Admin sees all orders; member cannot update or delete

```bash
curl -s -c admin-cookies.txt -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@dreamkit.local\",\"password\":\"admin1234\"}"

curl -s -b admin-cookies.txt http://localhost:8000/api/orders
curl -s -o /dev/null -w "%{http_code}" -b cookies.txt -X PATCH http://localhost:8000/api/orders/<ANY_ORDER_ID> \
  -H "Content-Type: application/json" -d "{\"status\":\"confirmed\"}"
```

**Expected**: Admin list includes both the guest order (step 2) and the member order (step 4). Member `PATCH` attempt returns `403`.

### 9. Admin updates status and deletes

```bash
curl -s -b admin-cookies.txt -X PATCH http://localhost:8000/api/orders/<ORDER_ID> \
  -H "Content-Type: application/json" -d "{\"status\":\"confirmed\",\"isPaid\":true,\"paymentMethod\":\"bank\"}"

curl -s -o /dev/null -w "%{http_code}" -b admin-cookies.txt -X DELETE http://localhost:8000/api/orders/<ORDER_ID>
curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/api/orders/track/<HASH_OF_DELETED_ORDER>
```

**Expected**: `PATCH` `200` with `status: "confirmed"`, `isPaid: true`, `paymentMethod: "bank"`; `DELETE` `204`; subsequent hash tracking of the deleted order returns `404`.

### 10. Swagger UI

Browse `http://localhost:8000/api/docs` → **Orders** tag.

**Expected**: `POST /orders` and `GET /orders/track/{hash}` show no lock (public); `GET /orders`, `GET /orders/{id}` show bearer + cookie auth; `PATCH /orders/{id}`, `DELETE /orders/{id}` show bearer + cookie auth with a 403 response documented.

## Next step

Run **`/speckit-tasks`** to generate the implementation task list, then **`/speckit-implement`**.
