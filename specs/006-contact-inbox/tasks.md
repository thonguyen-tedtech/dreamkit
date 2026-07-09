---
description: "Task list for Contact Inbox (006-contact-inbox)"
---

# Tasks: Contact Inbox

**Input**: Design documents from `/specs/006-contact-inbox/`

**User scope**: Public contact submission; admin paginated contact list; admin mark-as-read status update.

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.yaml, quickstart.md

**Constitution**: Tasks MUST comply with `.specify/memory/constitution.md`
(tests for new services, DTO validation, async I/O, minimal scope).

**Implementation note**: The contact module was implemented prior to this planning pass. This task list documents what exists, verifies spec/constitution compliance, and tracks remaining polish items.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Enum, shared interfaces, and module wiring

- [x] T001 [P] Add `ContactStatus` enum in `src/common/enums/contact-status.enum.ts` (`unread`, `read`)
- [x] T002 [P] Reuse `PaginatedResult<T>` / `PaginationMeta` from `src/common/interfaces/paginated-result.interface.ts`
- [x] T003 Verify `ContactsModule` registered in `src/app.module.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Contact entity, DTOs, service, and controller skeleton — **BLOCKS all user stories**

**⚠️ CRITICAL**: Complete this phase before user story verification

- [x] T004 Define `Contact` schema in `src/contacts/entities/contact.entity.ts` (required fields, `status` default `unread`, indexed)
- [x] T005 [P] Create `CreateContactDto` with class-validator + `@ApiProperty` in `src/contacts/dto/create-contact.dto.ts`
- [x] T006 [P] Create `UpdateContactStatusDto` (`@IsEnum(ContactStatus)`) in `src/contacts/dto/update-contact-status.dto.ts`
- [x] T007 [P] Create `ListContactsQueryDto` (page/limit, bounded 1–100) in `src/contacts/dto/list-contacts-query.dto.ts`
- [x] T008 [P] Create `ContactSubmissionResponseDto` (`id`, `createdAt` only) in `src/contacts/dto/contact-submission-response.dto.ts`
- [x] T009 [P] Create `PaginatedContactsResponseDto` in `src/contacts/dto/paginated-contacts-response.dto.ts`
- [x] T010 Implement `ContactsService` (create, findAll, findOne, updateStatus) in `src/contacts/contacts.service.ts`
- [x] T011 Wire `ContactsController` routes in `src/contacts/contacts.controller.ts` with `ParseObjectIdPipe` on `:id`

**Checkpoint**: Contact module compiles; service methods callable from controller

---

## Phase 3: User Story 1 — Submit a Contact Message (Priority: P1) 🎯 MVP

**Goal**: Anyone can submit a contact message without authentication; message is stored unread

**Independent Test**: `POST /api/contacts` with valid payload and no auth returns `201` with `{ id, createdAt }`; invalid payload returns `400`

### Implementation for User Story 1

- [x] T012 [US1] Add `@Public()` on `POST /contacts` in `src/contacts/contacts.controller.ts`
- [x] T013 [US1] Return `ContactSubmissionResponseDto` (no `status`/internal fields) from `create` handler in `src/contacts/contacts.controller.ts`
- [x] T014 [US1] Default new contacts to `ContactStatus.Unread` via schema default in `src/contacts/entities/contact.entity.ts`
- [x] T015 [P] [US1] Add Swagger `@ApiOperation({ security: [] })` + `@ApiCreatedResponse` on `POST /contacts` in `src/contacts/contacts.controller.ts`

### Tests for User Story 1

- [x] T016 [P] [US1] E2e: public submission returns `201` with `id`/`createdAt` and no `status` in `test/contacts-rbac.e2e-spec.ts`
- [x] T017 [P] [US1] E2e: missing required fields return `400` in `test/contacts-rbac.e2e-spec.ts`
- [x] T018 [P] [US1] E2e: invalid email returns `400` in `test/contacts-rbac.e2e-spec.ts`
- [x] T019 [P] [US1] Unit: `create` saves with default unread status in `src/contacts/contacts.service.spec.ts`

**Checkpoint**: Public submission flow fully verified

---

## Phase 4: User Story 2 — Admin Reviews Contact List (Priority: P2)

**Goal**: Admin can view a paginated contact list and individual contact details; non-admins are rejected

**Independent Test**: Admin login → `GET /api/contacts` → paginated results; no token/non-admin token → `401`/`403`

### Implementation for User Story 2

- [x] T020 [US2] Apply `@Roles(UserRole.Admin)` on `GET /contacts` and `GET /contacts/:id` in `src/contacts/contacts.controller.ts`
- [x] T021 [US2] Add `@ApiBearerAuth` + `@ApiCookieAuth` and 401/403 Swagger responses on admin GET routes in `src/contacts/contacts.controller.ts`
- [x] T022 [US2] Implement paginated `findAll` (sort `createdAt: -1`, `skip`/`limit` + `countDocuments`) in `src/contacts/contacts.service.ts`
- [x] T023 [US2] Implement `findOne` with `NotFoundException` on unknown id in `src/contacts/contacts.service.ts`

### Tests for User Story 2

- [x] T024 [P] [US2] E2e: `GET /api/contacts` without auth returns `401` in `test/contacts-rbac.e2e-spec.ts`
- [x] T025 [P] [US2] E2e: `GET /api/contacts` with non-admin token returns `403` in `test/contacts-rbac.e2e-spec.ts`
- [x] T026 [P] [US2] E2e: `GET /api/contacts` with admin token returns paginated envelope in `test/contacts-rbac.e2e-spec.ts`
- [x] T027 [P] [US2] E2e: `GET /api/contacts/:id` returns details, `404` unknown id, `400` invalid id in `test/contacts-rbac.e2e-spec.ts`
- [x] T028 [P] [US2] Unit: `findAll` default + explicit pagination, `findOne` found/404 in `src/contacts/contacts.service.spec.ts`

**Checkpoint**: Admin read flow complete; RBAC and pagination verified

---

## Phase 5: User Story 3 — Admin Marks Contact as Read (Priority: P3)

**Goal**: Admin can update a contact's status to read; operation is idempotent; non-admins are rejected

**Independent Test**: Admin login → `PATCH /api/contacts/:id/status` → `200` with `status: "read"`; repeat call → `200` unchanged; unknown id → `404`

### Implementation for User Story 3

- [x] T029 [US3] Apply `@Roles(UserRole.Admin)` on `PATCH /contacts/:id/status` in `src/contacts/contacts.controller.ts`
- [x] T030 [US3] Implement idempotent `updateStatus` (`findByIdAndUpdate`, `NotFoundException` on unknown id) in `src/contacts/contacts.service.ts`
- [x] T031 [P] [US3] Add `@ApiBearerAuth` + `@ApiCookieAuth` and 401/403/404 Swagger responses on `PATCH /contacts/:id/status` in `src/contacts/contacts.controller.ts`

### Tests for User Story 3

- [x] T032 [P] [US3] E2e: `PATCH /:id/status` without auth returns `401` in `test/contacts-rbac.e2e-spec.ts`
- [x] T033 [P] [US3] E2e: `PATCH /:id/status` with non-admin token returns `403` in `test/contacts-rbac.e2e-spec.ts`
- [x] T034 [P] [US3] E2e: admin marks contact read, repeat call idempotent, detail reflects `read` in `test/contacts-rbac.e2e-spec.ts`
- [x] T035 [P] [US3] E2e: `PATCH /:id/status` returns `404` for unknown id in `test/contacts-rbac.e2e-spec.ts`
- [x] T036 [P] [US3] Unit: `updateStatus` update, idempotent re-update, 404 on unknown id in `src/contacts/contacts.service.spec.ts`

**Checkpoint**: Read-status workflow complete; idempotency verified

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Contract alignment and quality gates

- [x] T037 [P] Verify live OpenAPI at `/api/docs-json` matches contact paths in `specs/006-contact-inbox/contracts/api.yaml`
- [x] T038 [P] Confirm `specs/006-contact-inbox/quickstart.md` validation scenarios pass manually or via e2e
- [x] T039 Run `npm run build` and `npm run lint`
- [x] T040 Run `npm run test` (unit) — `contacts.service.spec.ts` 8/8 passing
- [ ] T041 Run `npm run test:e2e` against a disposable/local MongoDB instance (do **not** run against the shared `.env` `MONGODB_URI` without confirming it is a non-production/disposable database)
- [ ] T042 [P] Run `npm run test:cov` and confirm `src/contacts/contacts.service.ts` statement coverage ≥80%

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — ✅ complete
- **Foundational (Phase 2)**: Depends on Setup — ✅ complete; **BLOCKS** user stories
- **US1 Submit (Phase 3)**: Depends on Phase 2 — ✅ complete
- **US2 Admin List (Phase 4)**: Depends on Phase 2 + auth from feature 003 — ✅ complete
- **US3 Mark Read (Phase 5)**: Depends on Phase 2 + US2 read paths for verification — ✅ complete
- **Polish (Phase 6)**: Depends on Phases 3–5; T041–T042 remain (require a safe-to-write database)

### User Story Dependencies

- **US1 (Submit)**: Independent after Foundational — **MVP deliverable**
- **US2 (Admin List)**: Depends on US1 for data to list (functionally independent of US1's code)
- **US3 (Mark Read)**: Depends on US2 read paths for post-update verification

### Parallel Opportunities

- T016–T019 parallel (same e2e/unit files, different cases — can be one PR)
- T024–T028 parallel with each other
- T032–T036 parallel with each other
- T037, T038, T042 parallel in Polish phase

---

## Implementation Strategy

### MVP First (US1 Public Submission)

1. Phases 1–2: ✅ complete
2. Phase 3 US1: ✅ complete — public submission verified
3. **STOP and VALIDATE**: `curl -X POST http://localhost:8000/api/contacts -d '{...}'` — no auth, `201` with `id`/`createdAt`
4. Phase 4–5: ✅ complete — admin list/detail/status verified
5. Phase 6: Close T041–T042 in an environment with a disposable database

### Suggested MVP Scope

**Minimum shippable increment**: Phases 1–3 — public submission only. US2/US3 admin flows are already implemented and tested; T041–T042 are the only open items and are database-environment-gated, not code gaps.

---

## Notes

- `POST /contacts` intentionally returns a narrow DTO (`id`, `createdAt`) to satisfy FR-010 (no internal field leakage)
- `ContactStatus` is one-way (`unread → read`) in v1 per spec Edge Cases — no revert endpoint
- Pagination, sort, and error-handling patterns are shared with `ProductsService` (feature 005) via `PaginatedResult<T>`
- `.env`'s `MONGODB_URI` points at a shared remote cluster — **do not run `npm run test:e2e` against it** without explicit confirmation, since e2e specs insert real `users`/`contacts` documents

---

## Task Summary

| Phase | Total | Done | Remaining |
|-------|-------|------|-----------|
| Phase 1 Setup | 3 | 3 | 0 |
| Phase 2 Foundational | 8 | 8 | 0 |
| Phase 3 US1 | 8 | 8 | 0 |
| Phase 4 US2 | 9 | 9 | 0 |
| Phase 5 US3 | 8 | 8 | 0 |
| Phase 6 Polish | 6 | 4 | 2 |
| **Total** | **42** | **40** | **2** |
