# Deploy to a VPS with Coolify

`docker-compose.coolify.yml` runs the whole stack: Postgres, Redis, API,
storefront (`web`) and admin. Only `web` and `admin` get public domains.
The API, database and Redis stay on Coolify's private network; browsers
reach the API through each app's own `/api` route. The admin's cookie
session and CSRF check depend on that.

## 1. Create the resource

1. In Coolify: **New Resource → Public/Private Git repository** → pick this repo and branch.
2. **Build pack:** Docker Compose.
3. **Base Directory:** `/`. **Docker Compose Location:** `/docker-compose.coolify.yml`.
4. Save. Coolify reads the file and lists its services and variables.

## 2. Domains

Under the resource's services, set a domain for each public service (Coolify issues HTTPS certificates):

| Service | Example | Port (already in the file) |
|---|---|---|
| `web` | `https://dreamkit.vn` | 13000 |
| `admin` | `https://admin.dreamkit.vn` | 13001 |

Leave `api`, `postgres` and `redis` without a domain. Point both DNS records at the VPS first.

The domains are compiled into the Next.js builds (`NEXT_PUBLIC_WEB_URL`, `NEXT_PUBLIC_ADMIN_URL`), so **redeploy after changing a domain**.

## 3. Environment variables

Coolify generates these once and keeps them across deploys. Don't edit them after the first deploy:

| Variable | Used for |
|---|---|
| `SERVICE_USER_POSTGRES`, `SERVICE_PASSWORD_64_POSTGRES` | Database login |
| `SERVICE_PASSWORD_REDIS` | Redis password |
| `SERVICE_PASSWORD_64_JWT` | Signs admin sessions (a new value signs everyone out) |
| `SERVICE_REALBASE64_32_TOTP` | Encrypts two-step secrets (a new value breaks two-step sign-in; recover with the emailed reset link) |
| `SERVICE_PASSWORD_ADMIN` | Password of the first admin (see step 4) |

**Required before the first deploy:**

| Variable | Example |
|---|---|
| `ADMIN_EMAIL` | `owner@dreamkit.vn`: first admin's sign-in, and where two-step reset links go |
| `MAIL_FROM` | `Dreamkit <noreply@dreamkit.vn>`: must be on a domain verified with your mail provider |

**Email:** set `RESEND_API_KEY` (recommended), or `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS`.

**Optional:**
- Product images: `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_URL` (the bucket's public r2.dev or custom domain, not `*.r2.cloudflarestorage.com`).
- Pre-orders: `BANK_BIN`, `BANK_NAME`, `BANK_ACCOUNT_NUMBER`, `BANK_ACCOUNT_NAME`.
- Push notifications: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`npx web-push generate-vapid-keys`).

Mark secrets (`RESEND_API_KEY`, `SMTP_PASS`, `R2_SECRET_ACCESS_KEY`, `VAPID_PRIVATE_KEY`) as **runtime only** so they aren't passed to the image builds.

## 4. Deploy and sign in

1. Click **Deploy**. The first build takes a few minutes. The API runs database migrations before it reports healthy, and `web`/`admin` start once it does.
2. On first boot, with no admin in the database, the API creates one from `ADMIN_EMAIL` and the generated `SERVICE_PASSWORD_ADMIN`. The log shows `Created the first admin account`.
3. Open the admin domain and sign in with that email and the password shown under **Environment Variables**.
4. Turn on two-step sign-in under **Cài đặt**.

Later deploys never touch existing accounts, even if you change these variables.

## Backups and operations

- Data lives in the `postgres-data`, `redis-data` and `api-uploads` volumes. Back up Postgres (Coolify's scheduled backups, or `pg_dump` from the `postgres` container).
- Health checks: the API serves `GET /api/health` (checks the database); the apps check their own home and login pages.
- Logs: per service in Coolify.
- Swagger and public sign-up are off. Turning them on needs a change to the compose file.
