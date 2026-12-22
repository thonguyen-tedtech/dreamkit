# Quickstart: Discount Code Management

**Feature**: `008-discount-code-management`

## Prerequisites

- Node.js 18+, MongoDB running
- Feature 005 (products) seeded — need at least one product id
- Feature 003 (auth) — need a seeded admin account
- `npm install`

## Setup

```bash
npm run seed:admin
npm run seed:products
npm run start:dev
```

## Validation scenarios

Reference: [contracts/api.yaml](./contracts/api.yaml), [data-model.md](./data-model.md)

### 1. Quality gates

```bash
npm run build
npm run lint
npm run test
npm run test:e2e
```

**Expected**: All pass, including new `src/discount-codes/discount-codes.service.spec.ts`, updated `src/orders/orders.service.spec.ts`, and `test/discount-codes-rbac.e2e-spec.ts`.

### 2. Admin creates a discount code

```bash
curl -s -c admin-cookies.txt -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@dreamkit.local\",\"password\":\"admin1234\"}"

curl -s -b admin-cookies.txt -X POST http://localhost:8000/api/discount-codes \
  -H "Content-Type: application/json" \
  -d "{\"code\":\"summer10\",\"percent\":10,\"description\":\"Summer promo\",\"minOrderTotal\":200000}"
```

**Expected**: `201`; response `code` is `"SUMMER10"` (normalized), `status` is `"active"`.

### 3. Duplicate code rejected

```bash
curl -s -o /dev/null -w "%{http_code}" -b admin-cookies.txt -X POST http://localhost:8000/api/discount-codes \
  -H "Content-Type: application/json" \
  -d "{\"code\":\"SUMMER10\",\"percent\":15,\"description\":\"dup\",\"minOrderTotal\":0}"
```

**Expected**: `409`.

### 4. Non-admin cannot manage discount codes

```bash
curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/api/discount-codes
```

**Expected**: `401` (no auth). Repeat with a member JWT for `403`.

### 5. Order checkout redeems a valid code

```bash
curl -s -X POST http://localhost:8000/api/orders \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Jane Doe\",\"phone\":\"+1-555-0100\",\"discountCode\":\"summer10\",\"paymentMethod\":\"cash\",\"items\":[{\"productId\":\"<PRODUCT_ID_PRICE_250000>\",\"quantity\":1,\"color\":\"black\",\"size\":\"M\"}]}"
```

**Expected**: `201`; `totalAmount` is 90% of the line-item sum; response includes `discountCode: "SUMMER10"`, `discountPercent: 10`, `paymentMethod: "cash"`, and `isPaid: false`.

### 6. Order below minOrderTotal rejected

```bash
curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:8000/api/orders \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Jane Doe\",\"phone\":\"+1-555-0100\",\"discountCode\":\"summer10\",\"paymentMethod\":\"cash\",\"items\":[{\"productId\":\"<CHEAP_PRODUCT_ID>\",\"quantity\":1,\"color\":\"black\",\"size\":\"M\"}]}"
```

**Expected**: `400` (line-item total below the code's `minOrderTotal`).

### 7. Unknown or inactive code rejected

```bash
curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:8000/api/orders \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Jane Doe\",\"phone\":\"+1-555-0100\",\"discountCode\":\"NOPE\",\"paymentMethod\":\"cash\",\"items\":[{\"productId\":\"<PRODUCT_ID>\",\"quantity\":1,\"color\":\"black\",\"size\":\"M\"}]}"
```

Then deactivate the code and retry:

```bash
curl -s -b admin-cookies.txt -X PATCH http://localhost:8000/api/discount-codes/<ID> \
  -H "Content-Type: application/json" -d "{\"status\":\"inactive\"}"

curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:8000/api/orders \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Jane Doe\",\"phone\":\"+1-555-0100\",\"discountCode\":\"summer10\",\"paymentMethod\":\"cash\",\"items\":[{\"productId\":\"<PRODUCT_ID>\",\"quantity\":1,\"color\":\"black\",\"size\":\"M\"}]}"
```

**Expected**: Both `400`.

### 8. `status` is no longer accepted on order create

```bash
curl -s -X POST http://localhost:8000/api/orders \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Jane Doe\",\"phone\":\"+1-555-0100\",\"status\":\"delivered\",\"paymentMethod\":\"cash\",\"items\":[{\"productId\":\"<PRODUCT_ID>\",\"quantity\":1,\"color\":\"black\",\"size\":\"M\"}]}"
```

**Expected**: `400` (unknown field, rejected by the global `ValidationPipe`'s `forbidNonWhitelisted`) — since `CreateOrderDto` no longer declares `status`.

### 9. Deleting a discount code doesn't change past orders

```bash
curl -s -b admin-cookies.txt -X DELETE http://localhost:8000/api/discount-codes/<ID>

curl -s http://localhost:8000/api/orders/track/<HASH_FROM_STEP_5>
```

**Expected**: `DELETE` → `204`; the tracked order still shows `discountCode: "SUMMER10"` and `discountPercent: 10` unchanged.

### 10. Swagger UI

Browse `http://localhost:8000/api/docs` → **DiscountCodes** tag (all admin-only) and **Orders** tag (`POST /orders` shows the new `discountCode` field, no `status` field).

## Next step

Run **`/speckit-tasks`** to generate the implementation task list, then **`/speckit-implement`**.
