# Quickstart: User CRUD, Auth & Email Verification

**Feature**: `003-user-role-management`

## Prerequisites

- Node.js 18+, MongoDB running
- `npm install`

## Environment (`.env`)

```env
PORT=8000
MONGODB_URI=mongodb://localhost:27017/dreamkit
JWT_SECRET=change-me-in-production
JWT_EXPIRES_IN=1d
BCRYPT_SALT_ROUNDS=10

SMTP_HOST=smtp.ethereal.email
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
MAIL_FROM=noreply@dreamkit.local

EMAIL_VERIFICATION_EXPIRES_HOURS=24

ADMIN_EMAIL=admin@dreamkit.local
ADMIN_PASSWORD=admin1234
```

## Validation steps

### 1. Quality gates

```bash
npm run build
npm run lint
```

### 2. Seed admin

```bash
npm run seed:admin
```

**Credentials**: `admin@dreamkit.local` / `admin1234` (display name: `admin`)

### 3. Admin login

```bash
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@dreamkit.local\",\"password\":\"admin1234\"}"
```

**Expected**: 200 with `accessToken`.

### 4. Register (public)

```bash
curl -X POST http://localhost:8000/api/auth/register \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"user@example.com\",\"name\":\"Jane User\",\"password\":\"secret123\",\"address\":\"1 Main St\",\"phone\":\"555-0100\"}"
```

**Expected**: 201 with `{ message, email }` — no JWT yet. Check logs/email for verification token.

### 5. Verify email

```bash
curl -X POST http://localhost:8000/api/auth/verify-email \
  -H "Content-Type: application/json" \
  -d "{\"token\":\"<TOKEN_FROM_EMAIL>\"}"
```

**Expected**: 200 — email verified.

### 6. User login (after verify)

```bash
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"user@example.com\",\"password\":\"secret123\"}"
```

**Expected**: 200 with JWT. Login before verify returns **403**.

### 7. Get own profile

```bash
curl http://localhost:8000/api/users/me \
  -H "Authorization: Bearer <USER_OR_ADMIN_TOKEN>"
```

**Expected**: 200 with own profile (no password). Works for both `user` and `admin` tokens. No token returns **401**.

### 8. Admin-only user CRUD

```bash
curl http://localhost:8000/api/users \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
```

**Expected**: 200 user list. User token or no token returns **401/403**.

## Related artifacts

- [spec.md](./spec.md)
- [plan.md](./plan.md)
- [data-model.md](./data-model.md)
- [contracts/api.yaml](./contracts/api.yaml)
