# Implementation Plan: Contact Inbox

**Branch**: `006-contact-inbox` | **Date**: 2026-07-09 | **Spec**: [spec.md](./spec.md)

**Input**: User description: "implement contact feature, user send contact, admin check list contact and update contact status to make read"

## Summary

Add a **ContactsModule** with a public `POST /contacts` submission endpoint and admin-only `GET /contacts`, `GET /contacts/:id`, `PATCH /contacts/:id/status` endpoints. Reuses the JWT + `RolesGuard` RBAC pattern from feature 003 and the pagination envelope pattern from feature 005.

> **Note**: This feature is already implemented in the codebase (`src/contacts/`, `test/contacts-rbac.e2e-spec.ts`). This plan documents the target architecture and confirms spec/constitution compliance.

## Technical Context

**Language/Version**: TypeScript 5.x / NestJS 11 / Node.js

**Primary Dependencies**: `@nestjs/mongoose`, `mongoose`, `class-validator`, existing JWT + `RolesGuard` from feature 003

**Storage**: MongoDB — `contacts` collection

**Testing**: Jest unit (`src/contacts/contacts.service.spec.ts`); Jest e2e (`test/contacts-rbac.e2e-spec.ts`)

**Target Platform**: REST API under `/api` prefix

**Project Type**: web-service

**Performance Goals**: Admin list p95 < 200 ms (constitution); paginated list default 20 items, max 100 per page

**Constraints**: Public submission requires no auth; admin routes require `UserRole.Admin`; no internal fields (status) leaked in public submission response

**Scale/Scope**: Single `ContactsModule`; no new cross-module dependencies beyond existing auth

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Reference: `.specify/memory/constitution.md` v1.0.1

- [x] **Code Quality**: NestJS layering (controller → service → Mongoose); strict DTOs with `class-validator`
- [x] **Testing**: Unit tests (`contacts.service.spec.ts`, 8 cases) + e2e RBAC tests (`contacts-rbac.e2e-spec.ts`, 14 cases)
- [x] **Performance**: Async I/O only; list paginated with default 20 / max 100
- [x] **Security**: Admin RBAC on list/detail/status routes; public create validated via DTO; no status/internal fields in submission response
- [x] **Simplicity**: Reuses global guards and pagination interface; no new dependencies

**Post-design re-check**: Pass.

## Project Structure

### Documentation (this feature)

```text
specs/006-contact-inbox/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/api.yaml
└── tasks.md              # /speckit-tasks
```

### Source Code

```text
src/
├── common/
│   ├── enums/contact-status.enum.ts
│   └── interfaces/paginated-result.interface.ts   # shared with products (005)
├── contacts/
│   ├── entities/contact.entity.ts
│   ├── dto/create-contact.dto.ts
│   ├── dto/update-contact-status.dto.ts
│   ├── dto/list-contacts-query.dto.ts
│   ├── dto/contact-submission-response.dto.ts
│   ├── dto/paginated-contacts-response.dto.ts
│   ├── contacts.controller.ts    # @Public POST; @Roles(Admin) list/detail/status
│   ├── contacts.service.ts
│   ├── contacts.service.spec.ts
│   └── contacts.module.ts

test/
└── contacts-rbac.e2e-spec.ts
```

**Structure Decision**: New `src/contacts/` feature module registered in `AppModule`, following the same controller/service/entity layering as `products/` and `orders/`.

## Phase 0: Research — Complete

See [research.md](./research.md).

## Phase 1: Design — Complete

| Artifact | Path | Status |
|----------|------|--------|
| Data model | [data-model.md](./data-model.md) | ✅ |
| API contract | [contracts/api.yaml](./contracts/api.yaml) | ✅ |
| Quickstart | [quickstart.md](./quickstart.md) | ✅ |

## Phase 2: Implementation Outline

### 1. Contact schema & DTOs ✅ (done)

- `Contact` schema: `name`, `email`, `phone?`, `message`, `status` (default `unread`), timestamps
- `CreateContactDto` — required fields validated (`IsString`/`IsEmail`/`MaxLength`)
- `UpdateContactStatusDto` — `IsEnum(ContactStatus)`
- `ListContactsQueryDto` — `page`/`limit` bounded (1–100, default 20)

### 2. Controller RBAC ✅ (done)

| Method | Route | Access |
|--------|-------|--------|
| POST | `/contacts` | `@Public()` |
| GET | `/contacts` | `@Roles(Admin)` |
| GET | `/contacts/:id` | `@Roles(Admin)` |
| PATCH | `/contacts/:id/status` | `@Roles(Admin)` |

### 3. Service layer ✅ (done)

- `create` — persists with default `unread` status
- `findAll` — paginated, sorted `createdAt: -1`, `{ data, meta }` envelope
- `findOne` — 404 via `NotFoundException`
- `updateStatus` — idempotent `findByIdAndUpdate`, 404 on unknown id

### 4. Tests & validation ✅ (done)

- Unit: `contacts.service.spec.ts` — create, findAll (default + explicit pagination), findOne (found/404), updateStatus (update, idempotent, 404)
- E2e: `contacts-rbac.e2e-spec.ts` — public create incl. validation 400s, admin-only 401/403 on list/detail/status, 404 on unknown id, 400 on invalid ObjectId, idempotent status update
- Build/lint: pass (`npm run build`, `npm run lint`)

### 5. Documentation sync

- Feature contract in `specs/006-contact-inbox/contracts/api.yaml`
- Swagger tags/security auto-generated from `@Api*` decorators (feature 004 pattern) — no separate registration needed

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| None | — | — |

## Coordination Notes

- **003**: Admin JWT + `RolesGuard` required for list/detail/status
- **004**: Swagger decorators on controller already produce docs; no manual OpenAPI wiring
- **005**: Reuses `PaginatedResult<T>` interface for the list envelope

## Next Command

Run **`/speckit-tasks`** to generate the verification task list, or **`/speckit-implement`** if gaps remain.
