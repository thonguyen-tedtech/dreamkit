# Data Model: User CRUD, Auth & Email

**Feature**: `003-user-role-management`  
**Date**: 2026-07-03

## User

**Collection**: `users`

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| email | string | required, unique, indexed | login identifier |
| name | string | required | |
| password | string | required | bcrypt hash; never in API responses |
| role | UserRole | required, default `user` | `user` \| `admin` |
| address | string | required | |
| phone | string | required | |
| createdAt | Date | auto | |
| updatedAt | Date | auto | |

### UserRole Enum

```typescript
enum UserRole {
  User = 'user',    // spec: USER
  Admin = 'admin',  // spec: ADMIN
}
```

## JWT Payload (logical)

| Claim | Type | Description |
|-------|------|-------------|
| sub | string | user `_id` |
| email | string | |
| role | UserRole | |

## DTOs

### RegisterDto (public)

| Field | Validation |
|-------|------------|
| email | `@IsEmail()` |
| name | `@IsNotEmpty()` |
| password | `@MinLength(6)` |
| address | `@IsNotEmpty()` |
| phone | `@IsNotEmpty()` |

Role: **not accepted** — service forces `user`.

### LoginDto

| Field | Validation |
|-------|------------|
| email | `@IsEmail()` |
| password | `@IsNotEmpty()` |

### CreateUserDto (admin)

Register fields + `@IsEnum(UserRole) role`

### UpdateUserDto

Partial of profile fields; admin may include `role`; self-update MUST strip `role` in service layer.

### AuthResponse

| Field | Type |
|-------|------|
| accessToken | string |
| user | UserPublic |

## Mail (logical)

| Event | Template | Trigger |
|-------|----------|---------|
| welcome | "Welcome, {name}" | after register success |

No persisted email queue in v1.

## Environment Variables

| Variable | Purpose |
|----------|---------|
| JWT_SECRET | token signing |
| JWT_EXPIRES_IN | default `1d` |
| BCRYPT_SALT_ROUNDS | default `10` |
| SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS | nodemailer |
| MAIL_FROM | sender address |
| ADMIN_EMAIL, ADMIN_PASSWORD | bootstrap seed |

## Business Rules

- Last admin cannot be deleted or demoted to `user`.
- Duplicate email → 409 Conflict.
- Login invalid credentials → 401 (generic message).
