# Data Model: API Documentation Tool

**Feature**: `004-api-doc-tool` | **Date**: 2026-07-06

This feature adds **no new MongoDB collections**. Configuration is environment-driven.

## Configuration Entity: SwaggerSettings

Runtime settings loaded via `@nestjs/config` from environment variables.

| Field | Env Var | Type | Default | Description |
|-------|---------|------|---------|-------------|
| enabled | `SWAGGER_ENABLED` | boolean | `true` in development, `false` in production | Whether Swagger UI and JSON export are mounted |
| path | `SWAGGER_PATH` | string | `docs` | URL segment under global prefix (`/api/docs`) |
| title | `SWAGGER_TITLE` | string | `dreamkit-api` | OpenAPI info title |
| description | `SWAGGER_DESCRIPTION` | string | API overview text | Shown in Swagger UI header |
| version | `SWAGGER_VERSION` | string | `0.1.0` (from package.json) | OpenAPI info version |

## Logical Entity: ApiEndpoint (documented, not persisted)

Represents an HTTP route surfaced in Swagger. Sourced from NestJS controller metadata at runtime.

| Attribute | Source | Notes |
|-----------|--------|-------|
| method | Controller decorator | GET, POST, PATCH, DELETE |
| path | Controller + route + global prefix | e.g. `/api/users/me` |
| tag | `@ApiTags()` | Groups: Auth, Users, Products, Orders |
| summary | `@ApiOperation()` | Human-readable one-liner |
| security | `@ApiBearerAuth()` / `@Public()` | JWT required or public |
| requestBody | DTO class | Generated from `@ApiProperty` / plugin |
| responses | `@ApiResponse()` | Status codes and schemas |

## Logical Entity: OpenApiDocument (generated, not persisted)

Machine-readable specification emitted at `/api/docs-json`.

| Section | Content |
|---------|---------|
| `info` | title, version, description |
| `servers` | `[{ url: '/api' }]` |
| `paths` | All documented endpoints |
| `components.schemas` | DTOs and entity response shapes |
| `components.securitySchemes` | `bearer` JWT scheme |

## Relationships

```text
SwaggerSettings (env)
    └── controls mounting of
            ├── Swagger UI (browser)
            └── OpenApiDocument (JSON export)

Controllers + DTOs (code)
    └── metadata scanned into
            OpenApiDocument.paths + components
```

## Validation Rules

- `SWAGGER_PATH` MUST NOT contain leading/trailing slashes.
- When `SWAGGER_ENABLED=false`, documentation routes MUST NOT be registered.
- Password fields in schemas MUST use `format: password` and example placeholders only.
