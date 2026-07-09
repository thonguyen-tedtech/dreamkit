# Research: User CRUD, Auth & Email

**Feature**: `003-user-role-management`  
**Date**: 2026-07-03

## 1. Authentication Stack

**Decision**: `@nestjs/passport` + `passport-local` (login) + `passport-jwt` (protected routes) + `@nestjs/jwt`.

**Rationale**: User explicitly requested Passport and passport-jwt; standard NestJS pattern for register/login + stateless API auth.

**Alternatives considered**:
- Manual JWT signing without Passport: less idiomatic, harder to test guards.
- Session cookies: not requested; JWT fits API clients.

---

## 2. Password Hashing

**Decision**: Keep existing `bcrypt` in `UsersService` / `AuthService` via `BCRYPT_SALT_ROUNDS` env.

**Rationale**: Already implemented; constitution requires bcrypt; no migration needed.

**Alternatives considered**:
- argon2: stronger but new dependency not requested.

---

## 3. Input Validation

**Decision**: `class-validator` on all DTOs; global `ValidationPipe` (already in `main.ts`).

**Rationale**: User requirement; aligns with constitution Principle IV.

**Alternatives considered**: Zod: not in stack, rejected.

---

## 4. Email (Nodemailer)

**Decision**: `nodemailer` via injectable `MailService`; send welcome email asynchronously after successful register (non-blocking); SMTP config from env.

**Rationale**: User requested nodemailer; welcome email confirms registration without blocking HTTP response; email failure logged but does not fail registration.

**Alternatives considered**:
- Email verification gate before login: adds token state; defer to v2 unless required—register remains immediately usable.
- SendGrid SDK: nodemailer explicitly requested.

**Env vars**: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`

---

## 5. Role Model

**Decision**: Enum `UserRole { User = 'user', Admin = 'admin' }` mapping spec terms USER/ADMIN; stored lowercase in MongoDB.

**Rationale**: Matches existing schema `role: string`; readable in JWT claims.

**Alternatives considered**:
- Uppercase in DB: inconsistent with 002 plan; normalize to lowercase.

---

## 6. User CRUD vs Auth Boundaries

**Decision**:
- `AuthModule`: `POST /auth/register`, `POST /auth/login`
- `UsersModule`: CRUD at `/users` with JWT + RBAC guards

**Rationale**: Single responsibility; register is public auth concern; admin CRUD stays on users controller.

**Alternatives considered**:
- Register on UsersController: mixes public signup with admin-only create.

---

## 7. Authorization Matrix

**Decision**: Implement per spec FR-004–FR-012 using `JwtAuthGuard`, `RolesGuard`, `@Roles()`, `@Public()`, `@CurrentUser()`.

| Route | Access |
|-------|--------|
| POST /auth/register | Public → role `user` |
| POST /auth/login | Public |
| GET /users | admin |
| POST /users | admin (any role assign) |
| GET /users/:id | admin OR self |
| PATCH /users/:id | admin OR self (self cannot change role) |
| DELETE /users/:id | admin (protect last admin) |

**Rationale**: Direct mapping from feature spec acceptance scenarios.

---

## 8. DTO Alignment

**Decision**: Extend DTOs with `address`, `phone`, `role` (admin-only on create/update); register DTO excludes role (forced to `user`).

**Rationale**: Entity already has fields; DTOs currently incomplete.

---

## 9. Testing

**Decision**: Mock `MailService` in unit tests; e2e uses Ethereal/test SMTP or mocked transporter.

**Rationale**: Constitution requires service specs; nodemailer must not send real mail in CI.

---

## 10. Overlap with Feature 002

**Decision**: Implement auth/RBAC in this feature (003); treat 002 as superseded for implementation—do not duplicate Swagger work unless added as optional follow-up.

**Rationale**: User plan input targets 003 feature directory; consolidate auth here.
