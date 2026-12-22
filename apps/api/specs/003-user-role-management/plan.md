# Implementation Plan: User CRUD, Auth & Email

**Branch**: `003-user-role-management` | **Date**: 2026-07-03 | **Spec**: [spec.md](./spec.md)

**Input**: Build APIs to CRUD user and login/register flow. Use bcrypt, class-validator, nodemailer, passport, passport-jwt.

## Summary

Implement **user CRUD with USER/ADMIN RBAC**, **register/login JWT auth** (Passport), **bcrypt** password hashing, **class-validator** DTOs, and **nodemailer** welcome emails on registration. Extends the existing NestJS + MongoDB app (`UsersModule` exists but lacks auth guards, full DTOs, and role enforcement).

## Technical Context

**Language/Version**: TypeScript 5.x / NestJS 11 / Node.js

**Primary Dependencies**:
- Existing: `@nestjs/mongoose`, `mongoose`, `bcrypt`, `class-validator`, `@nestjs/config`
- New: `@nestjs/jwt`, `@nestjs/passport`, `passport`, `passport-jwt`, `passport-local`, `nodemailer`

**Storage**: MongoDB (Mongoose)

**Testing**: Jest unit + Supertest e2e

**Target Platform**: Node.js REST API (`/api` prefix)

**Project Type**: web-service

**Performance Goals**: p95 < 200 ms for CRUD; register/login < 500 ms excluding SMTP latency

**Constraints**: Passwords never returned; register always `user` role; SMTP failure must not fail registration

**Scale/Scope**: Auth module, mail module, user CRUD hardening, guards, DTO alignment, seed script, tests

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Reference: `.specify/memory/constitution.md` v1.0.1

- [x] **Code Quality**: Module separation (auth, mail, users); strict DTOs; NestJS layering
- [x] **Testing**: AuthService, UsersService RBAC, MailService specs + auth e2e
- [x] **Performance**: Async bcrypt/SMTP; paginate user list if >100 (optional v1 follow-up)
- [x] **Security**: bcrypt, JWT secret in env, RBAC, no role escalation on register
- [x] **Simplicity**: Two roles; welcome email only (no verification queue in v1)

**Post-design re-check**: Pass. Pagination on admin user list recommended as polish task.

## Project Structure

### Documentation

```text
specs/003-user-role-management/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/api.yaml
└── tasks.md          # /speckit-tasks
```

### Source Code

```text
src/
├── auth/
│   ├── auth.module.ts
│   ├── auth.controller.ts
│   ├── auth.service.ts
│   ├── auth.service.spec.ts
│   ├── dto/register.dto.ts
│   ├── dto/login.dto.ts
│   ├── strategies/jwt.strategy.ts
│   ├── strategies/local.strategy.ts
│   ├── guards/jwt-auth.guard.ts
│   ├── guards/roles.guard.ts
│   └── decorators/roles.decorator.ts, public.decorator.ts, current-user.decorator.ts
├── mail/
│   ├── mail.module.ts
│   ├── mail.service.ts
│   └── mail.service.spec.ts
├── common/enums/user-role.enum.ts
├── users/                    # MODIFY
│   ├── users.controller.ts   # add guards, GET /me
│   ├── users.service.ts      # RBAC helpers, last-admin guard
│   ├── users.service.spec.ts
│   └── dto/                  # add address, phone, role
├── app.module.ts
└── main.ts

scripts/seed-admin.ts
.env.example                  # JWT + SMTP vars
```

## Phase 0: Research — Complete

See [research.md](./research.md). All NEEDS CLARIFICATION resolved.

## Phase 1: Design — Complete

| Artifact | Path | Status |
|----------|------|--------|
| Data model | [data-model.md](./data-model.md) | ✅ |
| API contract | [contracts/api.yaml](./contracts/api.yaml) | ✅ |
| Quickstart | [quickstart.md](./quickstart.md) | ✅ |

## Phase 2: Implementation Outline

### 1. Dependencies & env
- Install passport/jwt/nodemailer packages
- Update `.env.example` with JWT + SMTP + admin seed vars

### 2. Common
- `UserRole` enum (`user`, `admin`)
- Update User schema: role default `user`, enum validation

### 3. Mail module
- `MailService.sendWelcomeEmail(to, name)` using nodemailer
- Config from `ConfigService`; log errors, do not throw on SMTP failure

### 4. Auth module
- `RegisterDto`, `LoginDto` with class-validator
- `AuthService`: register (bcrypt, force role user, welcome email), login, validateUser
- `LocalStrategy`, `JwtStrategy`
- `AuthController`: POST `/auth/register`, `/auth/login`
- Return `{ accessToken, user }`

### 5. Guards & decorators
- Global `JwtAuthGuard` with `@Public()` on auth routes
- `RolesGuard` + `@Roles(UserRole.Admin)`
- `@CurrentUser()` for `/users/me`

### 6. Users CRUD + RBAC
- Extend DTOs: `address`, `phone`, `role` (admin create)
- Controller rules per [contracts/api.yaml](./contracts/api.yaml)
- Service: `assertCanAccessUser`, `assertLastAdmin`, strip role on self-update
- Admin-only: list, create, delete
- Self or admin: get by id, patch

### 7. Tests
- Unit: auth login/register, RBAC denials, mail mock
- E2e: register → login → me → admin list 403 → admin CRUD

### 8. Seed
- `scripts/seed-admin.ts` + npm script

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| None | — | — |

## Coordination Notes

- Feature **002-jwt-auth-rbac-swagger** overlaps; implement auth in **003** per this plan. Swagger can be a follow-up task.
- Feature **001-quality-testing-performance** pagination/tests can apply after core auth ships.

## Next Command

Run **`/speckit-tasks`** to generate implementation tasks.
