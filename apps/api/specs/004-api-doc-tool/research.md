# Research: API Documentation Tool (Swagger)

**Feature**: `004-api-doc-tool` | **Date**: 2026-07-06

## R1: Documentation library for NestJS

**Decision**: Use `@nestjs/swagger` (Swagger UI + OpenAPI 3 generator) integrated in `main.ts`.

**Rationale**:
- Official NestJS integration; reads controller/DTO metadata at runtime.
- Delivers all three user stories: browsable UI (US1), try-it-out (US2), JSON/YAML export (US3).
- Works with existing `class-validator` DTOs via `@ApiProperty` decorators or the Nest CLI Swagger plugin.
- Supports JWT bearer auth scheme matching current Passport JWT setup.

**Alternatives considered**:
| Alternative | Rejected because |
|-------------|------------------|
| Manual OpenAPI YAML only (`specs/003/.../api.yaml`) | Drifts from code; violates FR auto-sync assumption |
| Redoc standalone | No built-in try-it-out; extra setup for NestJS |
| Postman collections | Not self-hosted; poor in-repo developer UX |
| Scalar / Stoplight | Extra dependency; `@nestjs/swagger` is sufficient for v1 |

---

## R2: Documentation URL and global prefix

**Decision**:
- Swagger UI: `GET /api/docs`
- OpenAPI JSON export: `GET /api/docs-json`
- Honor existing global prefix `api` via `DocumentBuilder` + `SwaggerModule.setup('docs', app, document, { useGlobalPrefix: true })`

**Rationale**: Keeps all API surfaces under `/api/*`; predictable for developers (`/api/docs`).

**Alternatives considered**:
- `/docs` without prefix — inconsistent with API routing
- Separate port for docs — unnecessary complexity

---

## R3: Production enable/disable

**Decision**: Environment variable `SWAGGER_ENABLED` (default `true` when `NODE_ENV=development`, default `false` when `NODE_ENV=production`).

**Rationale**: Satisfies FR-010; safe production default without blocking dev UX.

**Alternatives considered**:
- Always enabled — security risk exposing internal API surface
- IP allowlist only — deferred; env toggle sufficient for v1

---

## R4: Auth documentation strategy

**Decision**:
- Register global security scheme `bearer` (JWT) in `DocumentBuilder`.
- Apply `@ApiBearerAuth()` at controller level for protected routes (`users`, default for non-`@Public()`).
- Mark public routes with `@ApiOperation({ security: [] })` or equivalent to override global security.
- Products/orders currently `@Public()` — document with empty security requirement.

**Rationale**: Matches existing `JwtAuthGuard` + `@Public()` pattern from feature 003.

---

## R5: DTO schema generation approach

**Decision**: Enable Nest CLI Swagger plugin in `nest-cli.json` **and** add explicit `@ApiProperty` / `@ApiPropertyOptional` on auth & user DTOs where enums/examples matter (role, order status, passwords as write-only examples).

**Rationale**: Plugin reduces boilerplate; explicit decorators improve examples (placeholder passwords per FR-008) and enum documentation.

**Alternatives considered**:
- Plugin only — weaker control over sensitive field examples
- Manual `@ApiProperty` on every field — verbose; hybrid is balanced

---

## R6: Testing strategy

**Decision**: E2e test in `test/swagger.e2e-spec.ts`:
- When `SWAGGER_ENABLED=true`: `/api/docs` returns 200 HTML; `/api/docs-json` returns OpenAPI JSON with `paths` containing `/auth/login`, `/users/me`.
- When `SWAGGER_ENABLED=false`: both return 404.

**Rationale**: Constitution requires e2e for changed endpoints; lightweight smoke test validates toggle + generation.

---

## R7: Scope boundaries

**Decision**: Document all existing REST controllers (auth, users, products, orders). No new business endpoints in this feature.

**Rationale**: SC-002 requires 100% endpoint coverage; scope is documentation-only.
