# Dreamkit monorepo

pnpm workspace with three apps and one shared package.

| Path              | Package            | What it is                                         | Dev port |
| ----------------- | ------------------ | -------------------------------------------------- | -------- |
| `apps/api`        | `@dreamkit/api`    | NestJS 11 REST API, PostgreSQL (TypeORM) + Redis   | 18000    |
| `apps/web`        | `@dreamkit/web`    | Next.js storefront                                 | 13000    |
| `apps/admin`      | `@dreamkit/admin`  | Next.js admin dashboard                            | 13001    |
| `packages/shared` | `@dreamkit/shared` | API clients, domain types, the store provider, UI primitives and the theme CSS shared by web and admin |

Both Next.js apps proxy `/api/*` to the API (`API_PROXY_URL`), so local dev needs no CORS setup.
The storefront has no customer accounts: checkout and pre-orders are guest orders, and customers follow an order at `/track-order` with its tracking code. Only admins sign in, at the admin app's `/login` page; any other admin page redirects there without an admin session. Cross-app links use `NEXT_PUBLIC_WEB_URL` and `NEXT_PUBLIC_ADMIN_URL`.

## Requirements

- Node.js 24 (≥ 22)
- pnpm 12 (`npm i -g pnpm@12` or `corepack enable`)
- Docker (for PostgreSQL/Redis locally, or for the full stack)

## Run everything in Docker

```bash
cp .env.example .env          # adjust JWT_SECRET / passwords
docker compose up -d --build  # postgres, redis, api, web, admin
```

- Storefront: http://localhost:13000
- Admin: http://localhost:13001
- API: http://localhost:18000/api (Swagger at `/api/docs`)
- PostgreSQL: localhost:15432, Redis: localhost:16379 (standard 5432/6379 inside the Docker network)

The API runs pending database migrations on start-up. To seed data, run the seed scripts from the host against the compose database (see below).

Each image builds from the repo root:

```bash
docker build -f apps/api/Dockerfile   -t dreamkit-api .
docker build -f apps/web/Dockerfile   -t dreamkit-web .
docker build -f apps/admin/Dockerfile -t dreamkit-admin .
```

`NEXT_PUBLIC_*` values and `API_PROXY_URL` are inlined at **build time** for web and admin. Pass them as `--build-arg`, or set them in `.env` for compose.

## Local development

```bash
pnpm install
docker compose up -d postgres redis      # infrastructure only
cp apps/api/.env.example apps/api/.env   # DATABASE_URL defaults to the compose postgres
pnpm --filter @dreamkit/api migration:run
pnpm --filter @dreamkit/api seed:admin   # optional: admin user from ADMIN_EMAIL / ADMIN_PASSWORD
pnpm --filter @dreamkit/api seed:products

pnpm dev:api     # http://localhost:18000
pnpm dev:web     # http://localhost:13000
pnpm dev:admin   # http://localhost:13001
# or all three at once: pnpm dev
```

## Common tasks

```bash
pnpm test        # unit tests in every package
pnpm build       # build api, web and admin
pnpm --filter @dreamkit/api migration:generate src/database/migrations/<Name>   # after changing an entity
```

## CI

- `.github/workflows/ci.yml`: install, unit tests, and builds on every PR and on pushes to `main`.
- `.github/workflows/docker.yml`: builds and pushes `ghcr.io/<repo>-{api,web,admin}` images on pushes to `main`.
