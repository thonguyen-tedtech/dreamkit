# Data Model: Contact Inbox

**Feature**: `006-contact-inbox` | **Date**: 2026-07-09

## Entity: Contact

MongoDB collection via Mongoose `Contact` schema (`src/contacts/entities/contact.entity.ts`).

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `_id` | ObjectId | auto | Internal identifier |
| `name` | string | yes | Sender name (max 100 chars) |
| `email` | string | yes | Sender email (validated format) |
| `phone` | string | no | Optional sender phone (max 30 chars) |
| `message` | string | yes | Message body (max 2000 chars) |
| `status` | enum | yes | `unread` \| `read`; default `unread`; indexed |
| `createdAt` | Date | auto | Submission timestamp |
| `updatedAt` | Date | auto | Last status-change timestamp |

### Validation rules

- `name`, `message`: non-empty strings with max-length caps (DTO `class-validator`)
- `email`: RFC-valid email format (`@IsEmail`)
- `phone`: optional, max 30 chars
- `status`: must be a `ContactStatus` enum value; defaults to `unread` on create
- DTO validation via `class-validator` + global `ValidationPipe`

### Indexes

- Index on `status` (admin inbox filtering/sorting readiness; current list sorts by `createdAt`)

---

## Enum: ContactStatus

`src/common/enums/contact-status.enum.ts`

| Value | Meaning |
|-------|---------|
| `unread` | Default state on submission; not yet reviewed |
| `read` | Admin has reviewed the message |

State transition: `unread → read` only (one-way in v1; see spec Edge Cases).

---

## Relationships

No relationships to other entities. `Contact` is a standalone inbound-message record; it does not reference `User`, `Product`, or `Order`.

---

## Access control matrix

| Operation | Route | Auth |
|-----------|-------|------|
| Submit | `POST /contacts` | Public — returns `{ id, createdAt }` only |
| List | `GET /contacts?page=&limit=` | Admin JWT — paginated `{ data, meta }` |
| Detail | `GET /contacts/:id` | Admin JWT — full document |
| Update status | `PATCH /contacts/:id/status` | Admin JWT — full updated document |

---

## List query parameters

| Param | Type | Default | Constraints | Description |
|-------|------|---------|-------------|--------------|
| `page` | integer | `1` | ≥ 1 | 1-based page number |
| `limit` | integer | `20` | 1–100 | Items per page |

### Paginated response envelope

| Field | Type | Description |
|-------|------|-------------|
| `data` | `Contact[]` | Contacts for the requested page, newest first |
| `meta.page` | number | Current page |
| `meta.limit` | number | Page size |
| `meta.total` | number | Total contacts in the inbox |
| `meta.totalPages` | number | `ceil(total / limit)`; `0` when empty |

### Submission response (public)

| Field | Type | Description |
|-------|------|--------------|
| `id` | string | Newly created contact id |
| `createdAt` | Date | Submission timestamp |
