# Implementation Plan: API Documentation Tool (Swagger)

**Branch**: `004-api-doc-tool` | **Date**: 2026-07-06 | **Spec**: [spec.md](./spec.md)

**Input**: Add Swagger interactive API documentation to dreamkit-api.

## Summary

Integrate **`@nestjs/swagger`** to expose interactive Swagger UI at `/api/docs` and OpenAPI JSON at `/api/docs-json`. Decorate existing controllers and DTOs so documentation auto-generates from code. Support JWT bearer auth in the UI, public-route overrides, and env-based enable/disable for production.

## Technical Context

**Language/Version**: TypeScript 5.x / NestJS 11 / Node.js

**Primary Dependencies**:
- Existing: NestJS, class-validator, Passport JWT, global `/api` prefix
- New: `@nestjs/swagger`, `swagger-ui-express` (transitive)

**Storage**: None (documentation is generated at runtime from code metadata)

**Testing**: Jest e2e smoke tests for docs routes when enabled/disabled

**Target Platform**: Node.js REST API

**Project Type**: web-service

**Performance Goals**: Docs page load < 3 s locally (SC-004); no impact on API latency when disabled

**Constraints**: No secrets in examples; docs disabled by default in production; zero new business endpoints

**Scale/Scope**: `main.ts` bootstrap, controller/DTO decorators across 4 modules, env config, e2e test

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Reference: `.specify/memory/constitution.md` v1.0.1

- [x] **Code Quality**: Swagger setup isolated in `main.ts` (+ optional `src/swagger.ts` helper); decorators on existing modules only
- [x] **Testing**: E2e smoke test for `/api/docs` and `/api/docs-json`; no heavy unit tests for third-party lib
- [x] **Performance**: Docs mounted only when enabled; no runtime overhead when disabled
- [x] **Security**: Placeholder password examples; production default off; JWT scheme documented not bypassed
- [x] **Simplicity**: Single new dependency (`@nestjs/swagger`); no separate DocModule unless bootstrap grows too large

**Post-design re-check**: Pass. One justified dependency for explicit spec requirement.

## Project Structure

### Documentation (this feature)

```text
specs/004-api-doc-tool/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/api.yaml      # Target OpenAPI contract (full API surface)
└── tasks.md                # /speckit-tasks
```

### Source Code

```text
src/
├── main.ts                   # MODIFY — SwaggerModule.setup when enabled
├── swagger.ts                # NEW (optional) — DocumentBuilder factory
├── auth/
│   ├── auth.controller.ts    # MODIFY — @ApiTags, @ApiOperation, responses
│   └── dto/*.ts              # MODIFY — @ApiProperty where needed
├── users/
│   ├── users.controller.ts   # MODIFY — @ApiTags, @ApiBearerAuth, @Roles docs
│   └── dto/*.ts              # MODIFY
├── products/
│   ├── products.controller.ts # MODIFY
│   └── dto/*.ts              # MODIFY
├── orders/
│   ├── orders.controller.ts  # MODIFY
│   └── dto/*.ts              # MODIFY
nest-cli.json                 # MODIFY — enable @nestjs/swagger plugin
.env.example                  # MODIFY — SWAGGER_* vars

test/
└── swagger.e2e-spec.ts       # NEW — enabled/disabled smoke tests
```

**Structure Decision**: Extend existing NestJS modules with Swagger decorators; bootstrap configuration in `main.ts` (or extracted `swagger.ts` helper if >30 lines).

## Phase 0: Research — Complete

See [research.md](./research.md). All technical decisions resolved.

## Phase 1: Design — Complete

| Artifact | Path | Status |
|----------|------|--------|
| Data model | [data-model.md](./data-model.md) | ✅ |
| API contract | [contracts/api.yaml](./contracts/api.yaml) | ✅ |
| Quickstart | [quickstart.md](./quickstart.md) | ✅ |

## Phase 2: Implementation Outline

### 1. Dependencies & environment

- Install `@nestjs/swagger`
- Add to `.env.example`:
  ```env
  SWAGGER_ENABLED=true
  SWAGGER_PATH=docs
  SWAGGER_TITLE=dreamkit-api
  SWAGGER_DESCRIPTION=Dreamkit REST API documentation
  SWAGGER_VERSION=0.1.0
  ```
- Default `SWAGGER_ENABLED` to `NODE_ENV !== 'production'` when unset

### 2. Swagger bootstrap (`main.ts`)

- Create `DocumentBuilder` with title, description, version, bearer JWT scheme
- `SwaggerModule.createDocument(app, config)`
- Conditionally `SwaggerModule.setup('docs', app, document, { useGlobalPrefix: true })` when enabled
- Log docs URL on startup when enabled

### 3. Nest CLI plugin (`nest-cli.json`)

```json
{
  "compilerOptions": {
    "plugins": [{ "name": "@nestjs/swagger", "options": { "classValidatorShim": true } }]
  }
}
```

### 4. Controller decorators

| Module | Tags | Security |
|--------|------|----------|
| Auth | `Auth` | Public routes: `@ApiOperation({ security: [] })` |
| Users | `Users` | `@ApiBearerAuth()`; admin routes note 403 for non-admin |
| Products | `Products` | GET public; POST/PATCH/DELETE admin (`@Roles`) |
| Orders | `Orders` | Public |

Add `@ApiOperation`, `@ApiResponse` for key status codes (201, 401, 403, 404, 409).

### 5. DTO decorators

- Add `@ApiProperty` / `@ApiPropertyOptional` with examples on auth DTOs (placeholder passwords)
- Document enums: `UserRole`, `OrderStatus`
- MongoId fields: `@ApiProperty({ example: '507f1f77bcf86cd799439011' })`

### 6. E2e tests

- `test/swagger.e2e-spec.ts`: docs routes 200 when enabled; 404 when disabled
- Assert OpenAPI JSON contains expected path keys

### 7. Validation

- Manual: open `/api/docs`, authorize with JWT, try login + `/users/me`
- `npm run build`, `npm run lint`, `npm run test:e2e`

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| New dependency `@nestjs/swagger` | Spec requires interactive OpenAPI docs + try-it-out | Manual YAML only drifts from code (see research R1) |

## Coordination Notes

- Supersedes deferred Swagger work from feature 003 plan/research
- Live docs replace need to manually sync `specs/003-user-role-management/contracts/api.yaml` — that file remains historical reference; `specs/004-api-doc-tool/contracts/api.yaml` is the full-surface target contract
- Products **read** endpoints remain public; **create/update/delete** require admin role (see Phase 7 in tasks.md)
- Orders remain `@Public()` today; auth hardening is out of scope

## Next Command

Run **`/speckit-tasks`** to generate implementation tasks.
