<!--
Sync Impact Report
- Version change: 1.0.0 → 1.0.1
- Modified principles: none (titles unchanged; clarifications in I–III)
- Added sections: Core Principles preamble (three focus pillars)
- Removed sections: none
- Templates:
  - .specify/templates/plan-template.md ✅ aligned (no change required)
  - .specify/templates/spec-template.md ✅ updated (constitution compliance note)
  - .specify/templates/tasks-template.md ✅ aligned (no change required)
  - .cursor/commands/speckit.constitution.md ✅ aligned
- Deferred TODOs: none
-->

# dreamkit-api Constitution

## Core Principles

This constitution is anchored on three non-negotiable pillars requested for
dreamkit-api: **code quality**, **testing standards**, and **performance
requirements** (Principles I–III). Principles IV–V extend those pillars with
security and scope discipline required by this API domain.

### I. Code Quality & Maintainability

All code MUST be readable, typed, and aligned with existing project conventions.

- TypeScript strict mode MUST remain enabled; `any` is forbidden except at
  third-party boundaries wrapped in typed adapters.
- Every module MUST follow NestJS layering: controller → service → persistence.
- Functions MUST have a single responsibility; files MUST own one concern.
- Changes MUST be minimal and focused—no unrelated refactors in the same PR.
- ESLint and Prettier MUST pass before merge (`npm run lint`, `npm run format`).
- Public methods and non-obvious logic MUST include JSDoc explaining *why*.
- DTOs MUST use `class-validator` decorators for every externally supplied field.

**Rationale**: A consistent, modular codebase reduces defects and onboarding cost
for a growing API surface (users, products, orders).

### II. Testing Standards

Behavior MUST be verified; tests MUST survive refactors that preserve behavior.

- Every new service, utility, or logic-heavy function MUST have a corresponding
  `*.spec.ts` using Jest.
- Tests MUST assert observable behavior (inputs/outputs, HTTP responses, errors),
  not internal implementation details.
- Success paths, failure paths, and meaningful edge cases MUST be covered.
- E2E tests MUST cover critical API flows when endpoints are added or changed.
- Service-layer statement coverage SHOULD target ≥80% for changed `*.service.ts`
  files (`npm run test:cov`).
- Tests MUST run in CI before merge (`npm run test`, `npm run test:e2e` when
  applicable).
- Mock external dependencies at boundaries; do not mock private methods.

**Rationale**: dreamkit-api handles business rules (stock, orders, auth-related
data). Untested logic in these paths is high-risk.

### III. Performance Requirements

The API MUST remain responsive and resource-efficient under expected load.

- All I/O MUST be asynchronous; blocking sync calls on the event loop are
  forbidden (`*Sync` file APIs, CPU-heavy work on the main thread).
- Database queries MUST be purposeful—avoid N+1 patterns; use projection,
  pagination, and indexes where lists grow.
- Large payloads MUST use streaming or pagination; unbounded list endpoints are
  forbidden without explicit approval.
- List endpoints MUST support pagination with a default page size and a hard
  maximum limit.
- Response-time target: p95 < 200 ms for standard CRUD under normal load.
- Memory usage MUST be bounded; long-lived closures and uncleaned listeners are
  forbidden.
- Performance regressions MUST be identified in plan/review before merge.

**Rationale**: NestJS + PostgreSQL can scale, but undisciplined queries and
blocking code undermine latency and stability.

### IV. Security & Data Integrity

User data and business invariants MUST be protected by default.

- Passwords MUST be hashed (bcrypt) before storage; plaintext passwords MUST
  never be persisted or returned in API responses.
- All input MUST be validated via DTOs and `ValidationPipe` (whitelist,
  forbidNonWhitelisted, transform).
- Secrets MUST live in environment variables (`.env`), never committed to source
  control.
- UUID primary keys MUST be validated on route params (`ParseUUIDPipe`) and DTO references (`@IsUUID()`).
- Order creation MUST enforce stock checks and atomic updates where possible.
- Authentication/authorization requirements MUST be explicit in specs before
  implementation.

**Rationale**: The API manages users, credentials, and transactional order
data—security failures are unacceptable.

### V. Simplicity & Scope Discipline

Prefer the simplest correct solution; avoid speculative abstraction.

- YAGNI: do not build features, abstractions, or config not required by the
  current spec.
- New dependencies MUST justify their cost; prefer built-in or existing stack
  choices (NestJS, TypeORM, class-validator).
- Scope creep in PRs MUST be rejected or split into separate changes.
- Complexity beyond these principles MUST be documented in the plan's
  Complexity Tracking table with rejected alternatives.

**Rationale**: Prevents over-engineering and keeps the codebase evolvable.

## Development Standards

### Stack & Conventions

- **Runtime**: Node.js with NestJS 11, TypeScript 5.x
- **Database**: PostgreSQL via TypeORM (`@nestjs/typeorm`), schema changes through migrations in `src/database/migrations`
- **Config**: `@nestjs/config` with `.env` / `.env.example`
- **Naming**: `camelCase` (vars/functions/files), `PascalCase` (classes/types),
  `UPPER_SNAKE_CASE` (constants/env vars)
- **Structure**: feature modules under `src/` (`users/`, `products/`, `orders/`)

### Pull Request Requirements

Every PR MUST:

1. Pass `npm run build`, `npm run lint`, and `npm run test`
2. Include tests for new/changed behavior (unless explicitly waived in spec)
3. Keep diffs focused and document breaking API changes in the PR description
4. Not commit secrets, `.env`, or local database artifacts

## Quality Gates

Plans and implementations MUST pass these gates before merge:

| Gate | Requirement |
|------|-------------|
| Build | `npm run build` succeeds |
| Lint | `npm run lint` succeeds with zero errors |
| Unit tests | `npm run test` passes; new logic has specs |
| Coverage | Changed services meet ≥80% statement coverage target |
| Validation | DTOs cover all new inputs; pipes configured |
| Security | No secrets in code; passwords hashed; IDs validated |
| Performance | No sync blocking I/O; list endpoints paginated when needed |
| Scope | Change matches spec; no unrelated edits |

## Governance

This constitution supersedes ad-hoc practices for dreamkit-api development.
All specs, plans, and tasks generated via Spec Kit MUST comply with these
principles.

**Amendment procedure**:

1. Propose changes via `/speckit-constitution` with rationale
2. Bump version per semantic rules below
3. Propagate updates to dependent templates and document in Sync Impact Report

**Versioning policy**:

- **MAJOR**: Principle removed or redefined incompatibly
- **MINOR**: New principle or materially expanded guidance
- **PATCH**: Clarifications, wording, non-semantic refinements

**Compliance review**: Every `/speckit-plan` MUST include a Constitution Check
section confirming gates are met or documenting justified violations.

**Version**: 1.0.1 | **Ratified**: 2026-07-03 | **Last Amended**: 2026-07-03
