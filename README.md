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

## Deploy (Coolify)

`docker-compose.coolify.yml` deploys the full stack to a VPS through Coolify, with generated secrets, HTTPS domains for `web` and `admin`, and a private API. See [docs/deploy-coolify.md](docs/deploy-coolify.md).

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

## Product images (Cloudflare R2)

Admins upload product photos from the product form ("Tải ảnh lên"). The API
resizes each image to at most 1920px, re-encodes it as WebP, stores it in an R2
bucket and saves the public URL on the product. Browsers never talk to R2
directly, so the bucket needs no CORS rules.

1. Cloudflare dashboard → **R2** → create a bucket (e.g. `dreamkit-products`).
2. Bucket → **Settings** → **Public access**: connect a custom domain
   (recommended, e.g. `images.dreamkit.vn`) or enable the `r2.dev` URL.
3. R2 → **Manage API tokens** → create a token with **Object Read & Write**
   on that bucket. Copy the access key ID and secret.
4. Set these in `.env` (Docker) or `apps/api/.env` (local), then restart the API:

   ```bash
   R2_ACCOUNT_ID=<account id from the R2 overview page>
   R2_BUCKET=dreamkit-products
   R2_ACCESS_KEY_ID=...
   R2_SECRET_ACCESS_KEY=...
   R2_PUBLIC_URL=https://images.dreamkit.vn   # or https://pub-xxxx.r2.dev
   ```

The API logs `Image uploads go to R2 bucket "..."` on boot. Without
`R2_ACCOUNT_ID` it still starts, and uploads return 503. If any other R2
variable is missing, the API refuses to start.

## Pre-order payment (VietQR)

Pre-orders must be paid up front by bank transfer. When a customer confirms a
pre-order, the storefront shows a VietQR code that any Vietnamese banking app
can scan. The code fills in the account, the exact amount and the order code
as the transfer content. The same QR stays on the order's tracking page until
the order is paid. The API forces `paymentMethod: bank` for any order that
contains a pre-order item.

Set the receiving account in `.env` (Docker) or `apps/api/.env`:

```bash
BANK_BIN=970436                  # 6-digit NAPAS BIN (Vietcombank 970436, Techcombank 970407, MB 970422, ACB 970416)
BANK_NAME=Vietcombank
BANK_ACCOUNT_NUMBER=...
BANK_ACCOUNT_NAME=CONG TY ...    # as the bank shows it
```

Until all four are set, pre-orders are refused with 503. Payments are matched
by hand: when the money arrives, an admin clicks **Xác nhận đã nhận tiền** on
the order.

## Admin two-factor sign-in (TOTP)

Each admin can add an authenticator app (Google Authenticator, Authy,
1Password…) in **Admin → Cài đặt → Xác thực hai bước**. Once it's on, sign-in
asks for the 6-digit code after the password.

- Codes work once (no replay); 5 wrong codes lock the code step for 15 minutes.
- **Lost the app?** On the code step choose *“Mất ứng dụng xác thực? Gửi link
  đặt lại qua email”*. The API emails a one-time link (valid 30 minutes) to
  `TOTP_RECOVERY_EMAIL`. Opening it and confirming turns two-factor off for
  that account; sign in with the password and set it up again. Only someone
  who knows the password can request the link.

Authenticator secrets are encrypted in the database (AES-256-GCM, bound to
the user). Two-factor can't be turned on until the key is set.

```bash
TOTP_RECOVERY_EMAIL=owner@yourdomain.vn        # mailbox only trusted people read
TOTP_ENCRYPTION_KEY=$(openssl rand -base64 32)   # keep it; changing it breaks enrolled admins
RESEND_API_KEY=re_...                           # Resend > API Keys
MAIL_FROM="Dreamkit <noreply@yourdomain.vn>"    # domain verified in Resend
```

Email goes through **Resend** when `RESEND_API_KEY` is set. Without it (local
development) Docker sends mail over SMTP to **Mailpit**, and every email
(including reset links) shows up at http://localhost:18025. If you ever lose
`TOTP_ENCRYPTION_KEY`, admins can still get in with the emailed reset link
after the new key is set.

## Admin push notifications (PWA)

The admin site can be installed as an app and sends a push notification to
admins' devices when a customer places an order or sends a contact message.
Orders an admin creates in the dashboard don't trigger one.

1. Generate VAPID keys once and put them in `.env` (Docker) or `apps/api/.env`:

   ```bash
   pnpm --filter @dreamkit/api exec web-push generate-vapid-keys
   VAPID_PUBLIC_KEY=...
   VAPID_PRIVATE_KEY=...
   VAPID_SUBJECT=mailto:you@yourdomain.vn
   ```

2. In the admin, click the bell in the header → **Bật thông báo** and allow
   notifications. **Gửi thử** sends a test to your own devices.
3. On iPhone/iPad, push only works from the installed app: Safari → Share →
   **Add to Home Screen**, then open Dreamkit Admin from the Home Screen and
   turn on the bell there (iOS 16.4+).

Push requires HTTPS in production (localhost is fine for development). Each
browser or device is turned on separately. Logging out turns it off on that
device. Devices the push service reports as gone are removed automatically.

## Common tasks

```bash
pnpm test        # unit tests in every package
pnpm build       # build api, web and admin
pnpm --filter @dreamkit/api migration:generate src/database/migrations/<Name>   # after changing an entity
```

Test orders for every status (re-runnable; tracked as `DK-90000-00001` to `DK-90000-00010`):

```bash
DATABASE_URL=postgres://dreamkit:dreamkit@localhost:15432/dreamkit pnpm --filter @dreamkit/api seed:orders
```

## CI

- `.github/workflows/ci.yml`: install, unit tests, and builds on every PR and on pushes to `main`.
- `.github/workflows/docker.yml`: builds and pushes `ghcr.io/<repo>-{api,web,admin}` images on pushes to `main`.
