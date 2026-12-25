# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `pnpm start:dev` — run with watch mode (port from `PORT` env, default 18000)
- `pnpm build` — `nest build`
- `pnpm lint` — ESLint with `--fix` over `src`, `apps`, `libs`, `test`
- `pnpm test` — Jest unit tests (rootDir `src`, matches `*.spec.ts`)
- `pnpm exec jest contacts.service.spec` — run a single unit test file by name pattern (works from repo root regardless of the `src` rootDir); add `-t "test name"` to filter to one test case
- `pnpm test:cov` — unit tests with coverage (constitution targets ≥80% statement coverage on changed `*.service.ts` files)
- `pnpm test:e2e` — Jest e2e (`test/jest-e2e.json`, matches `*.e2e-spec.ts`); boots the full `AppModule` against the real `DATABASE_URL` in `.env` (migrations run on boot) — there is no in-memory/test database, so **do not run this against a shared or production database** without confirming it's safe to write throwaway rows to it. A throwaway `docker run postgres:17-alpine` is the easy option.
- `pnpm migration:generate src/database/migrations/<Name>` — diff entities against the database in `DATABASE_URL` and write a migration; `pnpm migration:run` / `pnpm migration:revert` apply / roll back. In production `node dist/main` runs pending migrations on boot unless `DB_MIGRATIONS_RUN=false` (then use `pnpm migration:run:prod`).
- `pnpm seed:admin` — upserts an admin user (by email) from `ADMIN_EMAIL`/`ADMIN_PASSWORD` env vars (uses the standalone TypeORM DataSource in `src/database/data-source.ts`, bypassing Nest DI)
- `pnpm seed:products` — upserts the sample catalog (fixed Snowflake ids) from `scripts/data/products.seed.ts`
- `pnpm seed:orders` — replaces 10 test orders (hashes `DK-90000-00001`…`00010`) covering every order status plus COD/bank, paid/unpaid pre-order, team, custom design and discount cases; marks seed product #5 as a pre-order. Needs `seed:products` first

## Architecture

**Stack**: NestJS 11, TypeScript 5 (`strictNullChecks`, `noImplicitAny`), PostgreSQL via TypeORM (`@nestjs/typeorm` 12, `typeorm` 1.x), `class-validator` DTOs, JWT auth via `passport-jwt`.

### Request pipeline

- Global prefix: every route is under `/api` (`src/configure-app.ts`).
- Global `ValidationPipe`: `whitelist` + `forbidNonWhitelisted` + `transform` — unknown DTO fields are rejected (400), not silently dropped.
- **Auth is opt-out, not opt-in.** `JwtAuthGuard` and `RolesGuard` are registered as `APP_GUARD` in `src/app.module.ts`, so every route requires a valid JWT by default. Use `@Public()` (`src/auth/decorators/public.decorator.ts`) to make a route public, and `@Roles(UserRole.Admin)` (`src/auth/decorators/roles.decorator.ts`) to restrict it further. Both guards read metadata via `Reflector.getAllAndOverride`, so a handler-level decorator overrides the controller-level one.
- JWT is accepted from **either** the `Authorization: Bearer` header or an HttpOnly cookie (name from `JWT_COOKIE_NAME`, default `access_token`) — see `src/auth/strategies/jwt.strategy.ts` + `jwt-cookie.extractor.ts`. `POST /auth/login` sets the cookie *and* returns the token in the response body, so both `curl` and Swagger's "Authorize" button work. The admin app relies on the cookie alone (it never stores the token; it restores the signed-in user from `GET /users/me`), and `POST /auth/logout` clears it.
- **CSRF**: `csrfGuard` (`src/auth/csrf.middleware.ts`) rejects a POST/PUT/PATCH/DELETE that carries the session cookie but no `X-Requested-With` header (403). The shared `apiFetch` always sends `X-Requested-With: dreamkit`; requests with an `Authorization` header are exempt. Testing cookie writes with `curl -b`? Add `-H 'X-Requested-With: x'`.
- Every primary key is a Snowflake id (`bigint`, filled in by the Postgres function `snowflake_id()`: milliseconds since 2024-01-01 in the upper bits, so ids sort by creation time), exposed as a **string** `id` because 64 bits do not fit a JS number. Route params that reference one go through `ParseSnowflakePipe` and DTO references use `@IsSnowflakeId()` (both in `src/common/snowflake.ts`), so a malformed id returns 400 instead of a Postgres cast error. The `SnowflakeIds` migration converted the old uuid keys and is one-way.

### Module layout

Each domain module (`auth`, `users`, `products`, `orders`, `contacts`, `mail`) follows the same layering: `*.module.ts` → `*.controller.ts` → `*.service.ts` → TypeORM `entities/*.entity.ts` (extending `src/database/base.entity.ts` for `id`/`createdAt`/`updatedAt`), with request/response DTOs under `dto/`. Services own all repository access (`@InjectRepository`); controllers never touch a `Repository` directly. Entities are picked up by `autoLoadEntities`, but any schema change needs a migration (`synchronize` is off).

Cross-module behavior worth knowing before touching these services:

- `OrdersService.create` runs in one `DataSource.transaction`: it reads products through `ProductsService.findOne(id, manager)` and decrements stock with `ProductsService.decrementStock` (a guarded `UPDATE … WHERE stock >= qty`), so concurrent orders cannot oversell; product caches are invalidated after commit. Order responses always carry `user` (sanitized, or `null`) and `items[].product` (or `null`) — see `OrdersService.present`.
- `UsersService.assertLastAdmin` blocks demoting or deleting the last remaining admin — relevant to any change touching `UsersService.update`/`remove`.
- Admin two-factor: `AuthService.login` returns `{ mfaRequired: true, mfaToken }` instead of a session when the user has TOTP on (`src/auth/totp/`). The mfaToken is signed with `JWT_SECRET + ':mfa'`, so it never passes the session guard; `POST /auth/login/totp` exchanges it plus a code for the session. TOTP secrets live in the separate `user_totp` table, never on `users`.
- `UsersService.sanitizeUser` strips `password` and email-verification fields before a user is returned anywhere. Reuse it (or an equivalent explicit DTO) instead of returning a raw `User` entity from a new endpoint.

### Testing notes

Unit specs mock repositories with `getRepositoryToken(Entity)` and the DataSource with `getDataSourceToken()`. Keep `@nestjs/typeorm` on v11 (CommonJS): v12 is ESM-only and Jest 29 cannot load it without a transform shim.

### Pagination convention

List endpoints share `PaginatedResult<T>` / `PaginationMeta` (`src/common/interfaces/paginated-result.interface.ts`): a `ListXQueryDto` with `page` (default 1) and `limit` (default 20, max 100, both `@Type(() => Number)` + validated), and a service method that calls `repository.findAndCount({ order, skip, take })` and wraps it with `toPaginatedResult` (`src/common/pagination.util.ts`), returning `{ data, meta }`. See `ProductsService.findAll` / `ContactsService.findAll` for the reference implementation before adding a new list endpoint. `OrdersService.findAll` is the filtered variant: it pages ids with a query builder (search folds Vietnamese accents with `translate`, see `orders/utils/fold-vietnamese.util.ts`), then loads those orders with their relations; dashboard totals come from `GET /orders/summary`, not from the list.

### Swagger

`src/swagger.ts` builds the OpenAPI document entirely from controller/DTO decorators (`@ApiTags`, `@ApiOperation`, `@ApiOkResponse`, etc.) — there is no manual per-feature registration step. It's mounted at `/api/{SWAGGER_PATH}` (default `docs`) when `SWAGGER_ENABLED=true` or `NODE_ENV !== 'production'`. Bearer/cookie auth scheme names are exported as `BEARER_AUTH_SCHEME` / `COOKIE_AUTH_SCHEME` from that file — reuse them in `@ApiBearerAuth()` / `@ApiCookieAuth()` rather than hardcoding scheme name strings.

### Spec-Kit (speckit) workflow

Feature work in this repo goes through GitHub's Spec Kit (`.specify/`). Slash-skills are installed for both Claude Code (`.claude/skills/speckit-*`) and Cursor (`.cursor/skills/speckit-*`), backed by the same PowerShell scripts in `.specify/scripts/powershell/`.

- Standard cycle: `/speckit-specify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-implement`, optionally with `/speckit-clarify` before planning and `/speckit-analyze` before implementing.
- Feature docs live in `specs/NNN-feature-name/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/api.yaml`, `quickstart.md`, `tasks.md`). The **active** feature is whatever `.specify/feature.json` points to — not necessarily the highest-numbered directory.
- `.specify/memory/constitution.md` is the project's binding quality bar: NestJS controller→service→persistence layering, ≥80% statement coverage target on changed services, async-only I/O, mandatory pagination on list endpoints, p95 < 200ms response target, bcrypt password hashing, DTO validation on every external input, UUID validation on route params, and YAGNI on new dependencies/abstractions. `/speckit-plan` is expected to show a Constitution Check against it, and Complexity Tracking for any justified violation.
