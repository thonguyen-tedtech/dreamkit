# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run start:dev` — run with watch mode (port from `PORT` env, default 8000)
- `npm run build` — `nest build`
- `npm run lint` — ESLint with `--fix` over `src`, `apps`, `libs`, `test`
- `npm run test` — Jest unit tests (rootDir `src`, matches `*.spec.ts`)
- `npx jest contacts.service.spec` — run a single unit test file by name pattern (works from repo root regardless of the `src` rootDir); add `-t "test name"` to filter to one test case
- `npm run test:cov` — unit tests with coverage (constitution targets ≥80% statement coverage on changed `*.service.ts` files)
- `npm run test:e2e` — Jest e2e (`test/jest-e2e.json`, matches `*.e2e-spec.ts`); boots the full `AppModule` against the real `MONGODB_URI` in `.env` — there is no in-memory/test database, so **do not run this against a shared or remote cluster** without confirming it's safe to write throwaway users/documents to it
- `npm run seed:admin` — upserts an admin user from `ADMIN_EMAIL`/`ADMIN_PASSWORD` env vars (connects via mongoose directly, bypassing Nest DI)
- `npm run seed:products` — upserts the sample catalog from `scripts/data/products.seed.ts`

## Architecture

**Stack**: NestJS 11, TypeScript 5 (`strictNullChecks`, `noImplicitAny`), MongoDB via `@nestjs/mongoose`, `class-validator` DTOs, JWT auth via `passport-jwt`.

### Request pipeline

- Global prefix: every route is under `/api` (`src/configure-app.ts`).
- Global `ValidationPipe`: `whitelist` + `forbidNonWhitelisted` + `transform` — unknown DTO fields are rejected (400), not silently dropped.
- **Auth is opt-out, not opt-in.** `JwtAuthGuard` and `RolesGuard` are registered as `APP_GUARD` in `src/app.module.ts`, so every route requires a valid JWT by default. Use `@Public()` (`src/auth/decorators/public.decorator.ts`) to make a route public, and `@Roles(UserRole.Admin)` (`src/auth/decorators/roles.decorator.ts`) to restrict it further. Both guards read metadata via `Reflector.getAllAndOverride`, so a handler-level decorator overrides the controller-level one.
- JWT is accepted from **either** the `Authorization: Bearer` header or an HttpOnly cookie (name from `JWT_COOKIE_NAME`, default `access_token`) — see `src/auth/strategies/jwt.strategy.ts` + `jwt-cookie.extractor.ts`. `POST /auth/login` sets the cookie *and* returns the token in the response body, so both `curl` and Swagger's "Authorize" button work.
- Any route param that references a Mongo `_id` should go through `ParseObjectIdPipe` (`src/common/pipes/parse-object-id.pipe.ts`) so a malformed id returns 400 instead of throwing inside Mongoose.

### Module layout

Each domain module (`auth`, `users`, `products`, `orders`, `contacts`, `mail`) follows the same layering: `*.module.ts` → `*.controller.ts` → `*.service.ts` → Mongoose `entities/*.entity.ts`, with request/response DTOs under `dto/`. Services own all Mongoose model access; controllers never touch a `Model` directly.

Cross-module behavior worth knowing before touching these services:

- `OrdersService.create` calls `ProductsService`/`UsersService` directly (not repositories) to validate stock and decrement it per line item. There's no multi-document transaction, so concurrent orders against the same product can race.
- `UsersService.assertLastAdmin` blocks demoting or deleting the last remaining admin — relevant to any change touching `UsersService.update`/`remove`.
- `UsersService.sanitizeUser` strips `password` and email-verification fields before a user is returned anywhere. Reuse it (or an equivalent explicit DTO) instead of returning a raw Mongoose user document from a new endpoint.

### Pagination convention

List endpoints share `PaginatedResult<T>` / `PaginationMeta` (`src/common/interfaces/paginated-result.interface.ts`): a `ListXQueryDto` with `page` (default 1) and `limit` (default 20, max 100, both `@Type(() => Number)` + validated), and a service method that runs `find().sort().skip().limit()` alongside `countDocuments()` in parallel, returning `{ data, meta }`. See `ProductsService.findAll` / `ContactsService.findAll` for the reference implementation before adding a new list endpoint.

### Swagger

`src/swagger.ts` builds the OpenAPI document entirely from controller/DTO decorators (`@ApiTags`, `@ApiOperation`, `@ApiOkResponse`, etc.) — there is no manual per-feature registration step. It's mounted at `/api/{SWAGGER_PATH}` (default `docs`) when `SWAGGER_ENABLED=true` or `NODE_ENV !== 'production'`. Bearer/cookie auth scheme names are exported as `BEARER_AUTH_SCHEME` / `COOKIE_AUTH_SCHEME` from that file — reuse them in `@ApiBearerAuth()` / `@ApiCookieAuth()` rather than hardcoding scheme name strings.

### Spec-Kit (speckit) workflow

Feature work in this repo goes through GitHub's Spec Kit (`.specify/`). Slash-skills are installed for both Claude Code (`.claude/skills/speckit-*`) and Cursor (`.cursor/skills/speckit-*`), backed by the same PowerShell scripts in `.specify/scripts/powershell/`.

- Standard cycle: `/speckit-specify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-implement`, optionally with `/speckit-clarify` before planning and `/speckit-analyze` before implementing.
- Feature docs live in `specs/NNN-feature-name/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/api.yaml`, `quickstart.md`, `tasks.md`). The **active** feature is whatever `.specify/feature.json` points to — not necessarily the highest-numbered directory.
- `.specify/memory/constitution.md` is the project's binding quality bar: NestJS controller→service→persistence layering, ≥80% statement coverage target on changed services, async-only I/O, mandatory pagination on list endpoints, p95 < 200ms response target, bcrypt password hashing, DTO validation on every external input, ObjectId validation on route params, and YAGNI on new dependencies/abstractions. `/speckit-plan` is expected to show a Constitution Check against it, and Complexity Tracking for any justified violation.
