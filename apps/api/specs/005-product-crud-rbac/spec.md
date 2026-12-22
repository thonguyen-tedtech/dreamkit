# Feature Specification: Product CRUD with Public Catalog

**Feature Branch**: `005-product-crud-rbac`

**Created**: 2026-07-06

**Status**: Draft

**Input**: User description: "build api to CURD products for admin, but get products and product detail api need to public to available for everyone to use. And update spec to create seed product file"

**Constitution**: All requirements MUST comply with `.specify/memory/constitution.md`
(code quality, testing standards, performance requirements, security, scope).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Browse Product Catalog (Priority: P1)

As a shopper or storefront visitor, I want to list all products and view a single product’s details without signing in, so I can discover items and decide what to buy.

**Why this priority**: Public catalog access is the primary customer-facing value. Without it, the store cannot display merchandise.

**Independent Test**: Call list and detail endpoints with no authentication and receive complete product information (name, price, category, colors, image, etc.).

**Acceptance Scenarios**:

1. **Given** products exist in the catalog, **When** anyone requests the product list, **Then** they receive a paginated set of products with display fields and no authentication is required.
2. **Given** pagination query parameters (`page`, `limit`), **When** a list request is made, **Then** the response includes the requested page, item limit, total count, and total pages in metadata.
3. **Given** a valid product internal identifier, **When** anyone requests product details, **Then** they receive that product’s full public profile.
4. **Given** an unknown product identifier, **When** a detail request is made, **Then** the system responds with a clear not-found indication.

---

### User Story 2 - Admin Manages Products (Priority: P2)

As an admin, I want to create, update, and delete products, so I can maintain the catalog without direct database access.

**Why this priority**: Catalog management is essential for operations but depends on authenticated admin access already established in the platform.

**Independent Test**: Authenticate as admin → create product → update fields → delete product; repeat with non-admin credentials and confirm write operations are denied.

**Acceptance Scenarios**:

1. **Given** an authenticated admin, **When** they submit a valid new product, **Then** the product is persisted and appears in the public list.
2. **Given** an authenticated admin, **When** they update an existing product, **Then** changes are saved and visible on subsequent public detail requests.
3. **Given** an authenticated admin, **When** they delete a product, **Then** it no longer appears in the public list or detail lookups.
4. **Given** a user with no token or a non-admin token, **When** they attempt create, update, or delete, **Then** the request is rejected with unauthorized or forbidden as appropriate.

---

### User Story 3 - Seed Initial Product Catalog (Priority: P3)

As a developer or operator, I want a repeatable seed file and command to load an initial product catalog, so environments can be bootstrapped consistently for demos, testing, and staging.

**Why this priority**: Seed data accelerates development and QA but is not required for runtime catalog browsing once products exist.

**Independent Test**: Run the seed command on an empty database → verify expected number of products exist → re-run seed → products are updated (upserted) without duplicates by fixed seed identifier.

**Acceptance Scenarios**:

1. **Given** a seed data file defining the initial catalog, **When** the seed command runs, **Then** all defined products are inserted or updated keyed by a fixed per-record `_id`.
2. **Given** seed data includes catalog attributes (name, price, category, colors, primary color, image, product type, new-arrival flag), **When** seed completes, **Then** public list/detail endpoints return those values.
3. **Given** seed is run multiple times, **When** product definitions unchanged, **Then** the catalog count remains stable with no duplicate products.

---

### Edge Cases

- What happens when admin deletes a product referenced by an existing order? (Assume orders retain historical reference or block delete — document in implementation; default: allow delete, orders keep snapshot data)
- How are invalid or missing required fields handled on create/update?
- What happens when list is empty before seed runs?
- What happens when `page` or `limit` are invalid (zero, negative, or limit above maximum)? (Return 400 validation error)
- What happens when `page` exceeds available pages? (Return empty `data` array with correct `meta.total`)
- Can two products share the same name? (Yes — no uniqueness constraint on product fields)
- Are product images required to be reachable URLs at seed time? (No — seed stores paths; availability is external)

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST expose a public endpoint to list products without authentication, returning a paginated response envelope.
- **FR-011**: Product list MUST accept optional `page` (≥ 1, default 1) and `limit` (1–100, default 20) query parameters and return `{ data, meta }` where `meta` includes `page`, `limit`, `total`, and `totalPages`.
- **FR-002**: System MUST expose a public endpoint to retrieve a single product by internal identifier.
- **FR-003**: System MUST restrict product create, update, and delete operations to authenticated admin users only.
- **FR-004**: System MUST validate all product input (required fields, types, enums) before persisting.
- **FR-006**: Product MUST include catalog attributes: name, price, category, available colors, primary color, image reference, product type, new-arrival flag, and stock quantity for inventory. Products MAY additionally carry a per-color image gallery, a collection/lookbook name with its own image gallery, and a video URL.
- **FR-007**: System MUST return appropriate error responses for unauthorized (401), forbidden (403), and not found (404) cases.
- **FR-008**: System MUST provide a version-controlled seed data file containing the initial product catalog (aligned with business sample catalog).
- **FR-009**: System MUST provide a seed command that upserts products from the seed file into the database.
- **FR-010**: Public product responses MUST NOT expose internal admin-only metadata or secrets.

### Key Entities

- **Product**: A sellable catalog item with display name, price, category, color variants, primary color, primary image path/URL, product type (`set` | `jersey` | `polo`), new-arrival flag, stock count, and optional video URL.
- **Product Image**: A per-color gallery photo belonging to a product (image path/URL, color, display position). Fully replaced whenever the product's `images` field is sent on create/update.
- **Collection Image**: A collection/lookbook photo belonging to a product (image path/URL, color, display position). Fully replaced whenever the product's `collectionImages` field is sent on create/update; paired with the product's `collectionName`.
- **Product Seed Record**: A row in the seed file mirroring Product attributes, keyed by a fixed `_id`, used to bootstrap or refresh catalog data. Does not seed images, collection images, or video URL.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Any unauthenticated user can retrieve a paginated product list and any single product detail within 2 seconds under normal load.
- **SC-002**: 100% of write attempts by non-admin users are rejected; 100% of valid admin write attempts succeed.
- **SC-003**: Seed command loads the complete initial catalog (all entries in seed file) in one run with zero duplicate products after completion.
- **SC-004**: Admin can complete create → update → delete flow for one product in under 1 minute using documented API steps.
- **SC-005**: Public catalog endpoints remain available when admin write endpoints are restricted (no coupling failure).

## Assumptions

- Admin authentication and role enforcement reuse the existing platform auth (JWT bearer and/or session cookie) from user role management.
- Product catalog follows the football-kit domain already reflected in sample seed data (Vietnamese product names, VND pricing).
- Read endpoints include paginated list (`page`, `limit`) and get-by-id; internal `_id` is the sole product identifier.
- Stock is tracked on the product for order fulfillment but stock changes on order are handled by the orders feature.
- Seed file lives in the repository under `scripts/data/` and is the single source of truth for bootstrap catalog content.
- Image values are stored as path/URL strings; CDN or static hosting is out of scope for this feature.

## Dependencies

- Requires authenticated admin role from feature 003 (user role management).
- Complements feature 004 (API documentation) for Swagger exposure of public vs admin product routes.
- Orders feature consumes product stock on purchase; product delete policy should not break historical orders.

## Out of Scope

- Image upload/hosting (delivered separately as `src/uploads/` — S3 with Sharp optimization, plus a local-disk route for the app's own EC2 instance; not part of this spec's contract)
- Customer-facing search or filters (may be a follow-up)
- Non-admin partial updates or merchant multi-tenancy
