---
description: "Task list for Swagger API docs + JWT cookie auth (004-api-doc-tool)"
---

# Tasks: API Documentation Tool (Swagger) + JWT Cookie Auth

**Input**: Design documents from `/specs/004-api-doc-tool/`

**User scope (from `/speckit-tasks` arguments)**:
- Add Swagger interactive API documentation
- Set up JWT authentication via **HttpOnly cookie** for Swagger try-it-out (in addition to existing Bearer header support)

**Prerequisites**: plan.md, spec.md, research.md, contracts/api.yaml

**Constitution**: Tasks MUST comply with `.specify/memory/constitution.md`
(tests for new auth logic, DTO validation, async I/O, minimal scope).

**Tests**: E2e smoke tests for Swagger routes and cookie-based auth flow per plan R6.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Install dependencies and configure environment

- [x] T001 Install `@nestjs/swagger` and `cookie-parser` (+ `@types/cookie-parser` devDependency) via npm
- [x] T002 [P] Add Swagger env vars (`SWAGGER_ENABLED`, `SWAGGER_PATH`, `SWAGGER_TITLE`, `SWAGGER_DESCRIPTION`, `SWAGGER_VERSION`) to `.env.example`
- [x] T003 [P] Add JWT cookie env vars (`JWT_COOKIE_NAME=access_token`, `JWT_COOKIE_SECURE`, `JWT_COOKIE_SAME_SITE`) to `.env.example`
- [x] T004 [P] Enable `@nestjs/swagger` CLI plugin with `classValidatorShim: true` in `nest-cli.json`

---

## Phase 2: Foundational (JWT Cookie + Swagger Bootstrap)

**Purpose**: Core auth cookie extraction and Swagger mounting — **BLOCKS all user stories**

**⚠️ CRITICAL**: Complete this phase before controller decorator work

- [x] T005 Create JWT cookie extractor helper in `src/auth/strategies/jwt-cookie.extractor.ts` reading `JWT_COOKIE_NAME` (default `access_token`)
- [x] T006 Update `src/auth/strategies/jwt.strategy.ts` — use `ExtractJwt.fromExtractors([fromAuthHeaderAsBearerToken(), cookieExtractor])` so API accepts Bearer **or** cookie
- [x] T007 Register `cookie-parser` middleware in `src/main.ts` before routes
- [x] T008 Create `src/swagger.ts` — `DocumentBuilder` with bearer JWT + cookie `apiKey` schemes; `createSwaggerDocument(app)` factory
- [x] T009 Wire conditional `SwaggerModule.setup` in `src/main.ts` using `SWAGGER_ENABLED` (default on in development, off in production) and log docs URL

**Checkpoint**: JWT readable from cookie; Swagger UI mounts at `/api/docs` when enabled

---

## Phase 3: User Story 1 — Browse API Endpoints (Priority: P1) 🎯 MVP

**Goal**: Developers open `/api/docs` and see all endpoints grouped by Auth, Users, Products, Orders

**Independent Test**: Open `http://localhost:8000/api/docs` — all REST endpoints listed with methods, paths, schemas; protected routes show auth requirement

### Implementation for User Story 1

- [x] T010 [P] [US1] Add `@ApiTags('Auth')`, `@ApiOperation`, `@ApiResponse` to `src/auth/auth.controller.ts`; mark public routes with empty security
- [x] T011 [P] [US1] Add `@ApiTags('Users')`, `@ApiBearerAuth()`, `@ApiCookieAuth()` to `src/users/users.controller.ts`
- [x] T012 [P] [US1] Add `@ApiTags('Products')` and `@ApiOperation` to `src/products/products.controller.ts` (public)
- [x] T013 [P] [US1] Add `@ApiTags('Orders')` and `@ApiOperation` to `src/orders/orders.controller.ts` (public)
- [x] T014 [P] [US1] Add `@ApiProperty` with placeholder examples to `src/auth/dto/register.dto.ts`, `login.dto.ts`, `verify-email.dto.ts`
- [x] T015 [P] [US1] Add `@ApiProperty` / enum docs to `src/users/dto/create-user.dto.ts` and `update-user.dto.ts`
- [x] T016 [P] [US1] Add `@ApiProperty` to `src/products/dto/create-product.dto.ts` and `update-product.dto.ts`
- [x] T017 [P] [US1] Add `@ApiProperty` to `src/orders/dto/create-order.dto.ts`, `create-order-item.dto.ts`, `update-order.dto.ts`

**Checkpoint**: Swagger UI shows full endpoint catalog with request/response schemas

---

## Phase 4: User Story 2 — Try It Out + JWT Cookie Auth (Priority: P2)

**Goal**: Login via Swagger sets HttpOnly JWT cookie; protected endpoints work in try-it-out without manually pasting Bearer token

**Independent Test**: Execute `POST /auth/login` in Swagger → cookie set → `GET /users/me` returns 200 without Authorize dialog; Bearer header still works for API clients

### Implementation for User Story 2

- [x] T018 [US2] Update `src/auth/auth.controller.ts` — on successful login, set HttpOnly JWT cookie (`JWT_COOKIE_NAME`, `maxAge` from `JWT_EXPIRES_IN`, `secure`/`sameSite` from env); keep `accessToken` in JSON body for backward compatibility
- [x] T019 [US2] Configure Swagger UI in `src/swagger.ts` — `swaggerOptions: { withCredentials: true }`; register global cookie security scheme alongside bearer
- [x] T020 [US2] Apply `@ApiCookieAuth()` + `@ApiBearerAuth()` on protected routes in `src/users/users.controller.ts`; document 401/403 `@ApiResponse` codes
- [x] T021 [P] [US2] Add `@ApiResponse` for 401/403/409 on `src/auth/auth.controller.ts` login/register/verify routes

**Checkpoint**: Swagger try-it-out authenticates via cookie after login; external clients can still use Authorization header

---

## Phase 5: User Story 3 — Export OpenAPI Spec (Priority: P3)

**Goal**: Machine-readable spec at `/api/docs-json` matches interactive UI

**Independent Test**: `curl http://localhost:8000/api/docs-json` returns OpenAPI JSON with auth, users, products, orders paths and both security schemes

### Implementation for User Story 3

- [x] T022 [US3] Verify generated OpenAPI at `/api/docs-json` includes all paths from `specs/004-api-doc-tool/contracts/api.yaml`
- [x] T023 [P] [US3] Update `specs/004-api-doc-tool/contracts/api.yaml` — add `cookieAuth` security scheme (`apiKey`, `in: cookie`, `name: access_token`) alongside `bearerAuth`

**Checkpoint**: Exported spec is valid OpenAPI 3 with cookie + bearer auth documented

---

## Phase 6: Polish & Cross-Cutting Concerns

- [x] T024 Create `test/swagger.e2e-spec.ts` — `/api/docs` and `/api/docs-json` return 200 when enabled, 404 when disabled; login sets cookie; authenticated `GET /users/me` via cookie succeeds
- [x] T025 [P] Update `specs/004-api-doc-tool/quickstart.md` with Swagger cookie auth flow (login → cookie → try `/users/me`)
- [x] T026 Run `npm run build`, `npm run lint`, and `npm run test:e2e`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup — **BLOCKS** all user stories
- **US1 Browse (Phase 3)**: Depends on Phase 2 Swagger bootstrap
- **US2 Cookie Auth + Try-it-out (Phase 4)**: Depends on Phase 2 JWT cookie extractor + Phase 3 controller tags (partial overlap OK — T018–T21 after T010–T011)
- **US3 Export (Phase 5)**: Depends on Phase 3 decorators (complete document)
- **Polish (Phase 6)**: Depends on all above

### User Story Dependencies

- **US1 (Browse)**: Independent after Foundational — MVP deliverable
- **US2 (Try-it-out + cookie)**: Depends on US1 controller decorators + Foundational cookie/JWT work
- **US3 (Export)**: Depends on US1; validates after US2 security schemes added

### Parallel Opportunities

- T002, T003, T004 parallel after T001
- T010–T017 parallel (different controller/DTO files) after Phase 2
- T014–T017 parallel with T010–T013
- T021, T023, T025 parallel within their phases

---

## Parallel Example: User Story 1

```bash
# Launch together after Phase 2:
Task: "Add @ApiTags to src/auth/auth.controller.ts"
Task: "Add @ApiTags to src/users/users.controller.ts"
Task: "Add @ApiTags to src/products/products.controller.ts"
Task: "Add @ApiTags to src/orders/orders.controller.ts"
Task: "Add @ApiProperty to src/auth/dto/*.ts"
```

---

## Implementation Strategy

### MVP First (US1 Browse + Foundational)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (JWT cookie + Swagger mount)
3. Complete Phase 3: US1 controller/DTO decorators
4. **STOP and VALIDATE**: Open `/api/docs` — all endpoints visible
5. Phase 4: Cookie login + try-it-out
6. Phase 5–6: Export validation + e2e + polish

### Suggested MVP Scope

**Minimum shippable increment**: Phases 1–3 — Swagger UI with full endpoint catalog. Add Phase 4 for cookie auth try-it-out experience.

---

## Notes

- Login response **retains** `accessToken` in JSON body — cookie is additive for Swagger/browser UX, not a breaking change
- `JWT_COOKIE_SECURE=true` recommended for production; `sameSite=lax` for local dev
- Swagger disabled in production by default (`SWAGGER_ENABLED=false` when `NODE_ENV=production`)
- Password fields in Swagger examples MUST use placeholders only (FR-008)
- Dual auth extraction order: Bearer header first, then cookie — standard Passport pattern

---

## Phase 7: Product Admin RBAC

**Goal**: Restrict product create, update, and delete to admin role; keep GET public

- [x] T027 Apply `@Roles(UserRole.Admin)` on POST, PATCH, DELETE in `src/products/products.controller.ts`; keep `@Public()` on GET routes
- [x] T028 [P] Update Swagger decorators on product admin routes in `src/products/products.controller.ts`
- [x] T029 [P] Update `specs/004-api-doc-tool/contracts/api.yaml` — product POST/PATCH/DELETE require auth + 401/403 responses
- [x] T030 Create `test/products-rbac.e2e-spec.ts` and run `npm run build`, `npm run lint`, `npm run test:e2e`

---

## Phase 8: Product Catalog Model & Seed

**Goal**: Align product schema with `product.example.js` and seed 16 catalog items

- [x] T031 Update `src/products/entities/product.entity.ts` — slug, category, colors, primaryColor, image, collar, type, isNew (+ stock for orders)
- [x] T032 [P] Add `ProductCollar` and `ProductType` enums in `src/common/enums/`
- [x] T033 [P] Update `src/products/dto/create-product.dto.ts` and `UpdateProductDto` for new fields
- [x] T034 Add `findBySlug` + `GET /products/by-slug/:slug` in `src/products/products.service.ts` and `products.controller.ts`
- [x] T035 Create `scripts/data/products.seed.ts` and `scripts/seed-products.ts`; add `npm run seed:products`
- [x] T036 [P] Update `specs/004-api-doc-tool/contracts/api.yaml`, `.env.example`, and `quickstart.md`
