# Quickstart: Product CRUD with Public Catalog

**Feature**: `005-product-crud-rbac`

## Prerequisites

- Node.js 18+, MongoDB running
- Feature 003 (auth + admin role) implemented
- `npm install`

## Environment

Ensure `.env` includes (see `.env.example`):

```env
MONGODB_URI=mongodb://localhost:27017/dreamkit
ADMIN_EMAIL=admin@dreamkit.local
ADMIN_PASSWORD=admin1234

UPLOADS_BASE_URL=/uploads
PRODUCT_SEED_STOCK=50
```

## Setup

```bash
npm run seed:admin
npm run seed:products
npm run start:dev
```

**Expected**: Seed reports 16 products upserted; API listens on port 8000.

## Validation scenarios

Reference: [contracts/api.yaml](./contracts/api.yaml), [data-model.md](./data-model.md)

### 1. Quality gates

```bash
npm run build
npm run lint
npm run test:e2e
```

**Expected**: All pass, including `test/products-rbac.e2e-spec.ts`.

### 2. Public list (no auth)

```bash
curl -s http://localhost:8000/api/products
curl -s "http://localhost:8000/api/products?page=1&limit=5"
```

**Expected**: JSON object with `data` (product array) and `meta` (`page`, `limit`, `total`, `totalPages`). Default `page=1`, `limit=20`. Each product has `name`, `price`, `category`, `colors`, `image`, `type` (`set`/`jersey`/`polo`), `stock`, plus `images: []` and `collectionImages: []` (empty unless the product has per-color or collection galleries).

### 2b. Invalid pagination

```bash
curl -s -o /dev/null -w "%{http_code}" "http://localhost:8000/api/products?page=0"
curl -s -o /dev/null -w "%{http_code}" "http://localhost:8000/api/products?limit=200"
```

**Expected**: `400` for out-of-range values.

### 3. Public detail by id

Copy `_id` from list response:

```bash
curl -s http://localhost:8000/api/products/<PRODUCT_ID>
```

**Expected**: `200` with the matching product.

### 4. Unknown product → 404

```bash
curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/api/products/000000000000000000000000
```

**Expected**: `404`

### 5. Unauthenticated create → 401

```bash
curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:8000/api/products \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Test\",\"price\":100,\"category\":\"Test\",\"colors\":[\"red\"],\"primaryColor\":\"red\",\"image\":\"/x.jpg\",\"type\":\"jersey\"}"
```

**Expected**: `401`

### 6. Admin create → update → delete

Login as admin (save cookie or token):

```bash
curl -s -c cookies.txt -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@dreamkit.local\",\"password\":\"admin1234\"}"
```

Create product:

```bash
curl -s -b cookies.txt -X POST http://localhost:8000/api/products \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"QA Test\",\"price\":99000,\"category\":\"Test\",\"colors\":[\"blue\"],\"primaryColor\":\"blue\",\"image\":\"/uploads/test.jpg\",\"type\":\"jersey\",\"stock\":10}"
```

**Expected**: `201` with created product `_id`.

To also attach a per-color gallery and a collection gallery on create/update, send `images`/`collectionImages` as arrays of `{ url, color, position? }` (each fully replaces the existing set for that product):

```bash
curl -s -b cookies.txt -X PATCH http://localhost:8000/api/products/<PRODUCT_ID> \
  -H "Content-Type: application/json" \
  -d "{\"images\":[{\"url\":\"/uploads/green-1.jpg\",\"color\":\"blue\",\"position\":0}],\"collectionName\":\"Storm Collection\",\"collectionImages\":[{\"url\":\"/uploads/storm-1.jpg\",\"color\":\"blue\",\"position\":0}]}"
```

**Expected**: `200`; response includes `images` and `collectionImages` arrays with the new entries.

Update:

```bash
curl -s -b cookies.txt -X PATCH http://localhost:8000/api/products/<PRODUCT_ID> \
  -H "Content-Type: application/json" \
  -d "{\"price\":88000}"
```

**Expected**: `200`; public GET shows updated price.

Delete:

```bash
curl -s -o /dev/null -w "%{http_code}" -b cookies.txt -X DELETE http://localhost:8000/api/products/<PRODUCT_ID>
```

**Expected**: `204`; product absent from list.

### 7. Seed idempotency

```bash
npm run seed:products
npm run seed:products
```

**Expected**: Both runs succeed; product count stable (16 by default); no duplicate products (upserted by fixed `_id`).

### 8. Swagger UI

Browse `http://localhost:8000/api/docs` → **Products** tag.

**Expected**:
- GET routes show no lock (public)
- POST/PATCH/DELETE show bearer + cookie auth (admin)

## Next step

Run **`/speckit-tasks`** to generate implementation/verification tasks, or **`/speckit-implement`** if executing remaining gaps.
