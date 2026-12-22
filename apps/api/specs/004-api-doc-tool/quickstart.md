# Quickstart: API Documentation Tool (Swagger)

**Feature**: `004-api-doc-tool`

## Prerequisites

- Node.js 18+, MongoDB running
- Feature 003 auth/users implemented
- `npm install` (includes `@nestjs/swagger` after implementation)

## Environment (`.env`)

Add to `.env` (see `.env.example` after implementation):

```env
SWAGGER_ENABLED=true
SWAGGER_PATH=docs
SWAGGER_TITLE=dreamkit-api
SWAGGER_DESCRIPTION=Dreamkit REST API documentation
SWAGGER_VERSION=0.1.0

JWT_COOKIE_NAME=access_token
JWT_COOKIE_SECURE=false
JWT_COOKIE_SAME_SITE=lax
```

When `SWAGGER_ENABLED=false` or `NODE_ENV=production` (default off), docs routes are not mounted.

## Validation steps

### 1. Quality gates

```bash
npm run build
npm run lint
npm run test:e2e
```

### 2. Start API

```bash
npm run start:dev
```

**Expected**: Console log includes Swagger URL when enabled, e.g. `http://localhost:8000/api/docs`

### 3. Open Swagger UI

Browse to:

```
http://localhost:8000/api/docs
```

**Expected**:
- Endpoints grouped by tags: **Auth**, **Users**, **Products**, **Orders**
- Public auth routes show no lock icon
- Protected user routes show bearer auth requirement

### 4. Export OpenAPI JSON

```bash
curl http://localhost:8000/api/docs-json
```

**Expected**: Valid JSON with `openapi`, `paths`, `components.securitySchemes.bearer`, and `components.securitySchemes.cookie`

Verify key paths exist:

```bash
curl -s http://localhost:8000/api/docs-json | findstr "/auth/login /users/me /products /orders"
```

### 5. Try public endpoint (register)

In Swagger UI:
1. Expand **Auth** → `POST /auth/register`
2. Click **Try it out**
3. Use example body with placeholder password
4. Execute

**Expected**: 201 or 409 (if already registered)

### 6. Try authenticated endpoint (JWT cookie)

1. Run `npm run seed:admin` if needed
2. In Swagger UI, execute **Auth → POST /auth/login** with `admin@dreamkit.local` / `admin1234`
3. The response sets an HttpOnly **`access_token`** cookie automatically (check browser devtools → Application → Cookies)
4. Execute **Users → GET /users/me** — no manual Authorize step required when using the same browser session

**Expected**: 200 with admin profile (no password field)

**Alternative (API clients)**: Use the `accessToken` from the JSON body as `Authorization: Bearer <token>`

### 7. Verify production disable

Set `SWAGGER_ENABLED=false`, restart API:

```bash
curl -o NUL -w "%{http_code}" http://localhost:8000/api/docs
```

**Expected**: `404`

### 8. Product admin RBAC

```bash
# Public read
curl http://localhost:8000/api/products

# Create without token → 401
curl -X POST http://localhost:8000/api/products \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Widget\",\"price\":9.99,\"stock\":10}"

# Create with admin token → 201
curl -X POST http://localhost:8000/api/products \
  -H "Authorization: Bearer <ADMIN_TOKEN>" \
  -H "Content-Type: application/json" \
  -d "{\"slug\":\"danang-storm-green\",\"name\":\"Set quần áo bóng đá Concept Da Nang Storm Green\",\"price\":210000,\"category\":\"Set quần áo bóng đá\",\"colors\":[\"green\",\"black\"],\"primaryColor\":\"green\",\"image\":\"/uploads/2025/11/STORM-GREEN-300x300.jpg\",\"collar\":\"regular\",\"type\":\"set\",\"isNew\":true,\"stock\":50}"
```

**Expected**: GET is public; POST/PATCH/DELETE require admin JWT (Bearer or cookie).

### 9. Seed product catalog

```bash
npm run seed:products
```

**Expected**: 16 football kit products from `product.example.js` upserted by slug. Optional env: `UPLOADS_BASE_URL`, `PRODUCT_SEED_STOCK`.

Verify:

```bash
curl http://localhost:8000/api/products/by-slug/danang-storm-green
```

### 10. Contract alignment (optional)

Compare generated spec to [contracts/api.yaml](./contracts/api.yaml) — paths and methods should match for all four resource groups.

## Related artifacts

- [spec.md](./spec.md)
- [plan.md](./plan.md)
- [research.md](./research.md)
- [data-model.md](./data-model.md)
- [contracts/api.yaml](./contracts/api.yaml)

## Next command

Run **`/speckit-implement`** — implementation complete; use this guide to validate.
