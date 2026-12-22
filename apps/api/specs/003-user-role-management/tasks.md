---
description: "Task list for User CRUD, Auth, Email Verification (003-user-role-management)"
---

# Tasks: User Role Management — Auth, Admin CRUD & Email Verification

**Input**: Design documents from `/specs/003-user-role-management/`

**User scope (from `/speckit-tasks` arguments)**:
- Seed admin account `admin` / `admin1234`
- Auth/authorization guards (NestJS middleware pattern)
- User CRUD restricted to **admin** role only
- Login / register APIs
- Email verification in register flow
- **GET `/users/me`** — authenticated user retrieves own profile (US2)

**Prerequisites**: plan.md, spec.md, data-model.md, contracts/api.yaml, research.md

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Install dependencies and configure environment

- [x] T001 Install auth/mail packages in `package.json` via `npm install @nestjs/jwt @nestjs/passport passport passport-jwt passport-local nodemailer`
- [x] T002 [P] Install dev type packages via `npm install -D @types/passport-jwt @types/passport-local @types/nodemailer`
- [x] T003 [P] Add JWT, SMTP, and admin seed variables to `.env.example` (`JWT_SECRET`, `JWT_EXPIRES_IN`, `SMTP_*`, `MAIL_FROM`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `EMAIL_VERIFICATION_EXPIRES_HOURS`)
- [x] T004 [P] Add `seed:admin` npm script in `package.json` pointing to `scripts/seed-admin.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared enums, schema, guards, and mail — MUST complete before user story phases

**⚠️ CRITICAL**: No story work until this phase is complete

- [x] T005 [P] Create `UserRole` enum in `src/common/enums/user-role.enum.ts` with `User = 'user'` and `Admin = 'admin'`
- [x] T006 Update User schema in `src/users/entities/user.entity.ts` — add `role` default `user`, `isEmailVerified` default `false`, `emailVerificationToken`, `emailVerificationExpires`, enum validation on role
- [x] T007 [P] Create `@Public()` decorator in `src/auth/decorators/public.decorator.ts`
- [x] T008 [P] Create `@Roles()` decorator in `src/auth/decorators/roles.decorator.ts`
- [x] T009 [P] Create `@CurrentUser()` decorator in `src/auth/decorators/current-user.decorator.ts`
- [x] T010 Create `JwtAuthGuard` in `src/auth/guards/jwt-auth.guard.ts` respecting `@Public()` routes
- [x] T011 Create `RolesGuard` in `src/auth/guards/roles.guard.ts` reading `@Roles()` metadata
- [x] T012 Register global `JwtAuthGuard` and `RolesGuard` as `APP_GUARD` providers in `src/app.module.ts`
- [x] T013 Create `MailModule` and `MailService` in `src/mail/mail.service.ts` using nodemailer with SMTP config from `ConfigService`
- [x] T014 [P] Add `sendVerificationEmail(to, name, token)` and `sendWelcomeEmail(to, name)` methods in `src/mail/mail.service.ts`
- [x] T015 Create `JwtModule` async config and import `PassportModule` in `src/auth/auth.module.ts` using `JWT_SECRET` and `JWT_EXPIRES_IN` from env

**Checkpoint**: Guards, mail, and schema ready — auth and CRUD stories can begin

---

## Phase 3: User Story 3 — Register, Verify Email & Login (Priority: P3) 🎯 Auth MVP

**Goal**: Public register with email verification gate; login only after verified; JWT issued on successful login

**Independent Test**: Register → receive verification email → verify via token → login returns JWT; login before verify returns 403

### Implementation for User Story 3

- [x] T016 [P] [US3] Create `RegisterDto` in `src/auth/dto/register.dto.ts` with class-validator (`email`, `name`, `password`, `address`, `phone`)
- [x] T017 [P] [US3] Create `LoginDto` in `src/auth/dto/login.dto.ts` with class-validator (`email`, `password`)
- [x] T018 [P] [US3] Create `VerifyEmailDto` in `src/auth/dto/verify-email.dto.ts` with `@IsString()` token field
- [x] T019 [US3] Implement `LocalStrategy` in `src/auth/strategies/local.strategy.ts` validating email/password via `AuthService.validateUser`
- [x] T020 [US3] Implement `JwtStrategy` in `src/auth/strategies/jwt.strategy.ts` extracting `{ sub, email, role }` payload
- [x] T021 [US3] Implement `AuthService.register` in `src/auth/auth.service.ts` — bcrypt hash, force role `user`, set `isEmailVerified=false`, generate verification token + expiry, persist user, send verification email via `MailService`
- [x] T022 [US3] Implement `AuthService.verifyEmail(token)` in `src/auth/auth.service.ts` — validate token/expiry, set `isEmailVerified=true`, clear token fields, send welcome email
- [x] T023 [US3] Implement `AuthService.login` in `src/auth/auth.service.ts` — reject unverified users with 403, issue JWT via `@nestjs/jwt` for verified users
- [x] T024 [US3] Create `AuthController` in `src/auth/auth.controller.ts` with `@Public()` routes: `POST /auth/register`, `POST /auth/verify-email`, `POST /auth/login`
- [x] T025 [US3] Wire `AuthModule` imports/exports in `src/auth/auth.module.ts` and import `AuthModule` in `src/app.module.ts`

**Checkpoint**: Register → verify → login flow works independently

---

## Phase 4: User Story 1 — Admin-Only User CRUD (Priority: P1)

**Goal**: Full user CRUD accessible only to `admin` role (per user scope — no USER access to `/users` CRUD)

**Independent Test**: Admin JWT can list/create/update/delete users; user JWT or no JWT gets 401/403 on all `/users` routes

### Implementation for User Story 1

- [x] T026 [P] [US1] Extend `CreateUserDto` in `src/users/dto/create-user.dto.ts` with `address`, `phone`, `@IsEnum(UserRole) role` and class-validator on all fields
- [x] T027 [P] [US1] Extend `UpdateUserDto` in `src/users/dto/update-user.dto.ts` with optional `address`, `phone`, `role`, `password` fields
- [x] T028 [US1] Update `UsersService.create` in `src/users/users.service.ts` to accept admin-assigned role and set `isEmailVerified=true` for admin-created users
- [x] T029 [US1] Add `assertLastAdmin` guard logic in `src/users/users.service.ts` preventing delete/demote of last admin
- [x] T030 [US1] Apply `@Roles(UserRole.Admin)` on entire `UsersController` in `src/users/users.controller.ts`
- [x] T031 [US1] Ensure all routes in `src/users/users.controller.ts` (`GET`, `POST`, `GET :id`, `PATCH :id`, `DELETE :id`) require admin role via global guards
- [x] T032 [US1] Remove or disable public unauthenticated access to user CRUD endpoints in `src/users/users.controller.ts` (no `@Public()` on users routes)

**Checkpoint**: Admin-only CRUD independently testable with seeded admin token

---

## Phase 5: Seed Admin & Bootstrap

**Goal**: Provision default admin credentials `admin` / `admin1234` for testing admin CRUD

- [x] T033 Create `scripts/seed-admin.ts` — connect MongoDB, upsert admin with email `admin@dreamkit.local`, name `admin`, password `admin1234` (bcrypt), role `admin`, `isEmailVerified=true`
- [x] T034 [P] Document seed credentials and `npm run seed:admin` usage in `specs/003-user-role-management/quickstart.md`

**Checkpoint**: `npm run seed:admin` then login with `admin@dreamkit.local` / `admin1234` yields admin JWT

---

## Phase 6: Polish & Cross-Cutting Concerns

- [x] T035 [P] Update `specs/003-user-role-management/contracts/api.yaml` with `POST /auth/verify-email` and email-verification response codes
- [x] T036 Run `npm run build` and `npm run lint` — fix any errors in `src/auth/`, `src/mail/`, `src/users/`
- [x] T037 Validate full flow manually per `specs/003-user-role-management/quickstart.md` (seed → login admin → CRUD user → register → verify → login user)

---

## Phase 7: User Story 2 — Get Own Profile (Priority: P2)

**Goal**: Any authenticated user (`user` or `admin`) can retrieve their own profile via `GET /users/me` without admin role

**Independent Test**: Login as user or admin → `GET /api/users/me` with Bearer token returns own profile (no password); unauthenticated request returns 401

### Implementation for User Story 2

- [x] T038 [US2] Refactor `src/users/users.controller.ts` — remove class-level `@Roles(UserRole.Admin)`; apply `@Roles(UserRole.Admin)` only on admin CRUD methods (`POST`, `GET /`, `GET :id`, `PATCH :id`, `DELETE :id`)
- [x] T039 [US2] Add `GET /users/me` route in `src/users/users.controller.ts` **before** `GET :id` using `@CurrentUser()` and `UsersService.sanitizeUser()` (no admin role required)
- [x] T040 [P] [US2] Add `getProfile(userId: string)` helper in `src/users/users.service.ts` that loads user by id and returns sanitized profile (reuse `findOne` + `sanitizeUser`)
- [x] T041 [P] [US2] Update `specs/003-user-role-management/contracts/api.yaml` — document `GET /users/me` accessible to any authenticated role
- [x] T042 [P] [US2] Add `/users/me` curl example to `specs/003-user-role-management/quickstart.md`
- [x] T043 [US2] Run `npm run build` and `npm run lint` — verify `src/users/users.controller.ts` route order and guards

**Checkpoint**: User and admin can both call `GET /users/me`; admin CRUD routes remain admin-only

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup — **BLOCKS** all user stories
- **US3 Auth (Phase 3)**: Depends on Foundational — can start before US1 but needs mail + guards
- **US1 Admin CRUD (Phase 4)**: Depends on Foundational + working login (Phase 3) for manual/automated testing
- **Seed (Phase 5)**: Depends on T006 schema — can run after Phase 2; must complete before US1 manual test
- **Polish (Phase 6)**: Depends on all above
- **US2 Self profile (Phase 7)**: Depends on Phase 3 (JWT login) and Phase 2 (guards, `@CurrentUser()`)

### User Story Dependencies

- **US3 (Auth)**: Independent after Foundational — delivers register/verify/login
- **US1 (Admin CRUD)**: Depends on JWT auth from US3 for testing; functionally independent if using direct DB seed token
- **US2 (Self profile)**: Depends on US3 login + `@CurrentUser()`; independent of US1 admin CRUD

### Parallel Opportunities

- T002, T003, T004 parallel after T001
- T005–T009 parallel (different files)
- T016–T018 parallel (DTOs)
- T026–T027 parallel (DTOs)
- T033–T034 parallel with T035 after contract stable

---

## Parallel Example: Foundational

```bash
# Launch together after T005:
Task: "Create @Public() in src/auth/decorators/public.decorator.ts"
Task: "Create @Roles() in src/auth/decorators/roles.decorator.ts"
Task: "Create @CurrentUser() in src/auth/decorators/current-user.decorator.ts"
Task: "Create MailService in src/mail/mail.service.ts"
```

---

## Implementation Strategy

### MVP First (US3 Auth + Seed + US1 Admin CRUD)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL)
3. Complete Phase 3: US3 register/verify/login
4. Complete Phase 5: Seed admin (`admin@dreamkit.local` / `admin1234`)
5. Complete Phase 4: US1 admin-only CRUD
6. **STOP and VALIDATE**: seed → admin login → CRUD; register → verify → user login
7. Phase 6: Polish

### Suggested MVP Scope

**Minimum shippable increment**: Phases 1–3 + Phase 5 (seed) — auth with email verification and admin bootstrap. Add Phase 4 for full admin user management.

---

## Notes

- NestJS uses **Guards** (not Express middleware) for auth/authorization — implemented in Phase 2 per user "middleware" intent
- Login identifier for seed admin: email `admin@dreamkit.local`, password `admin1234` (display name `admin`)
- Register does **not** return JWT until email is verified; login enforces `isEmailVerified`
- User CRUD is **admin-only** — `GET /users/me` is the self-service read endpoint for any authenticated user (US2)
