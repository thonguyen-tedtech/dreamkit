# Quickstart: Contact Inbox

**Feature**: `006-contact-inbox`

## Prerequisites

- Node.js 18+, MongoDB running
- Feature 003 (auth + admin role) implemented
- `npm install`

## Environment

Ensure `.env` includes (see `.env.example`):

```env
MONGODB_URI=mongodb://localhost:27017/dreamkit
ADMIN_EMAIL=admin@dreamkit.local
ADMIN_PASSWORD=admin1234
```

## Setup

```bash
npm run seed:admin
npm run start:dev
```

**Expected**: API listens on port 8000.

## Validation scenarios

Reference: [contracts/api.yaml](./contracts/api.yaml), [data-model.md](./data-model.md)

### 1. Quality gates

```bash
npm run build
npm run lint
npm run test
npm run test:e2e
```

**Expected**: All pass, including `src/contacts/contacts.service.spec.ts` and `test/contacts-rbac.e2e-spec.ts`.

### 2. Public submission (no auth)

```bash
curl -s -X POST http://localhost:8000/api/contacts \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Jane Doe\",\"email\":\"jane.doe@example.com\",\"message\":\"Hi, do you have this jersey in size M?\"}"
```

**Expected**: `201` with `{ id, createdAt }` only — no `status` field exposed.

### 2b. Validation errors

```bash
curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:8000/api/contacts \
  -H "Content-Type: application/json" -d "{\"name\":\"Jane Doe\"}"

curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:8000/api/contacts \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Jane Doe\",\"email\":\"not-an-email\",\"message\":\"x\"}"
```

**Expected**: `400` for missing fields and invalid email.

### 3. Admin list without auth → 401

```bash
curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/api/contacts
```

**Expected**: `401`

### 4. Admin login and list

```bash
curl -s -c cookies.txt -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@dreamkit.local\",\"password\":\"admin1234\"}"

curl -s -b cookies.txt "http://localhost:8000/api/contacts?page=1&limit=20"
```

**Expected**: `200` with `{ data, meta }`; `data` includes the message submitted in step 2, sorted newest first.

### 5. Non-admin token → 403

Log in as a regular user and repeat step 4's list/detail/status calls with that token.

**Expected**: `403` on all three admin routes.

### 6. Contact detail and not-found/invalid-id cases

```bash
curl -s -b cookies.txt http://localhost:8000/api/contacts/<CONTACT_ID>
curl -s -o /dev/null -w "%{http_code}" -b cookies.txt http://localhost:8000/api/contacts/507f1f77bcf86cd799439011
curl -s -o /dev/null -w "%{http_code}" -b cookies.txt http://localhost:8000/api/contacts/not-a-valid-id
```

**Expected**: `200` with full contact (status `unread`); `404` for unknown id; `400` for malformed id.

### 7. Mark as read (idempotent)

```bash
curl -s -b cookies.txt -X PATCH http://localhost:8000/api/contacts/<CONTACT_ID>/status \
  -H "Content-Type: application/json" -d "{\"status\":\"read\"}"

curl -s -b cookies.txt -X PATCH http://localhost:8000/api/contacts/<CONTACT_ID>/status \
  -H "Content-Type: application/json" -d "{\"status\":\"read\"}"
```

**Expected**: Both calls return `200` with `status: "read"`; second call succeeds without error (idempotent).

### 8. Swagger UI

Browse `http://localhost:8000/api/docs` → **Contacts** tag.

**Expected**:
- `POST /contacts` shows no lock (public)
- `GET /contacts`, `GET /contacts/:id`, `PATCH /contacts/:id/status` show bearer + cookie auth (admin)

## Next step

Run **`/speckit-tasks`** to generate the verification task list, or **`/speckit-implement`** if executing remaining gaps.
