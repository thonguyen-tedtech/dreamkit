# Research: Contact Inbox

**Feature**: `006-contact-inbox` | **Date**: 2026-07-09

## R1: Public submit vs admin read/update split

**Decision**: Method-level access control — `@Public()` on `POST /contacts`; `@Roles(UserRole.Admin)` on `GET /contacts`, `GET /contacts/:id`, `PATCH /contacts/:id/status`.

**Rationale**: Matches spec FR-001 and FR-005, and mirrors the `ProductsController` public-read/admin-write split from feature 005 (inverted here: public write, admin read). Global `JwtAuthGuard` + `RolesGuard` already registered in `AppModule`.

**Alternatives considered**:
| Alternative | Rejected because |
|-------------|------------------|
| Class-level `@Public()` on ContactsController | Would expose admin list/detail/status to anyone |
| Separate `/admin/contacts` route prefix | Duplicates routing; unnecessary scope for a single resource |

---

## R2: Contact status lifecycle

**Decision**: Two-state enum `unread` → `read`, default `unread` on create. `PATCH /contacts/:id/status` sets status idempotently (setting `read` on an already-`read` contact succeeds without error).

**Rationale**: Matches spec FR-004, FR-007, and edge case "no revert to unread in v1". Mirrors `ContactStatus` as a dedicated `src/common/enums/contact-status.enum.ts`, consistent with `OrderStatus`/`ProductType` enum placement.

---

## R3: Pagination strategy

**Decision**: Reuse the existing `PaginatedResult<T>` / `PaginationMeta` interface (`src/common/interfaces/paginated-result.interface.ts`) introduced for products (feature 005). Offset pagination via `page` (default 1) and `limit` (default 20, max 100), sorted `createdAt: -1`.

**Rationale**: Matches spec FR-006, FR-009 and constitution's "list endpoints MUST support pagination with default + hard maximum". No new interface needed — the shape is domain-agnostic.

**Alternatives considered**:
| Alternative | Rejected because |
|-------------|------------------|
| Cursor-based pagination | Overkill for an admin inbox; no high-churn feed |
| Unbounded list | Violates constitution performance gate; fails SC-005 |

---

## R4: Error handling

**Decision**:
| Case | Status |
|------|--------|
| Invalid/missing required field on submit | 400 (DTO validation via `ValidationPipe`) |
| No JWT on admin route | 401 (`JwtAuthGuard`) |
| Non-admin JWT on admin route | 403 (`RolesGuard`) |
| Unknown contact id | 404 (`NotFoundException`) |
| Malformed ObjectId in `:id` | 400 (`ParseObjectIdPipe`) |

**Rationale**: Matches spec FR-008 exactly; reuses `ParseObjectIdPipe` already used by `ProductsController`/`OrdersController`.

---

## R5: Response shaping (no internal field leakage)

**Decision**: `POST /contacts` returns a dedicated `ContactSubmissionResponseDto` (`id`, `createdAt` only) instead of the full contact document, so `status` and other admin-facing fields are never exposed to the public caller.

**Rationale**: Matches spec FR-010 directly. Admin routes (`GET /contacts`, `GET /contacts/:id`) return the full document since the caller is already authorized.

---

## R6: Testing strategy

**Decision**:
- Unit: `src/contacts/contacts.service.spec.ts` — create, findAll (default + explicit pagination), findOne (found/404), updateStatus (update, idempotent, 404)
- E2e: `test/contacts-rbac.e2e-spec.ts` — public create (success + 400s), admin-only enforcement (401/403) on list/detail/status, 404/400 on detail and status update, idempotent status update round-trip
- Manual: quickstart curl flow

---

## R7: Implementation status (pre-plan)

**Decision**: Core feature **already implemented** in codebase prior to this plan. `ContactsModule` is registered in `AppModule`; `npm run build` and `npm run lint` pass; unit tests (8/8) pass. Plan/tasks document the architecture and confirm spec/constitution alignment rather than introducing new code.

**Existing artifacts**:
- `src/contacts/` module (entity, DTOs, service, controller, module)
- `src/common/enums/contact-status.enum.ts`
- Unit tests: `src/contacts/contacts.service.spec.ts`
- E2e tests: `test/contacts-rbac.e2e-spec.ts`
- Swagger decorators (feature 004 pattern) on all routes
