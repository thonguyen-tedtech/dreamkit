# Feature Specification: Contact Inbox

**Feature Branch**: `006-contact-inbox`

**Created**: 2026-07-07

**Status**: Draft

**Input**: User description: "implement contact feature, user send contact, admin check list contact and update contact status to make read"

**Constitution**: All requirements MUST comply with `.specify/memory/constitution.md`
(code quality, testing standards, performance requirements, security, scope).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Submit a Contact Message (Priority: P1)

As a website visitor or customer, I want to send a contact message without signing in, so I can ask questions or request support from the business.

**Why this priority**: Capturing inbound messages is the core customer-facing value. Without submission, there is nothing for admins to review.

**Independent Test**: Submit a valid contact form with no authentication and receive a success confirmation; the message is stored with an unread status.

**Acceptance Scenarios**:

1. **Given** a visitor on the contact page, **When** they submit a valid message (name, email, message), **Then** the system saves the contact and returns a success confirmation without requiring login.
2. **Given** required fields are missing or invalid (e.g., malformed email), **When** submission is attempted, **Then** the system rejects the request with clear validation feedback.
3. **Given** a successful submission, **When** the message is stored, **Then** its initial status is unread.

---

### User Story 2 - Admin Reviews Contact List (Priority: P2)

As an admin, I want to view a paginated list of contact messages, so I can monitor inbound inquiries and prioritize responses.

**Why this priority**: Admins need visibility into all submissions before they can mark items as read.

**Independent Test**: Authenticate as admin → request contact list → receive paginated results with sender details, message preview or full content, status, and submission time.

**Acceptance Scenarios**:

1. **Given** an authenticated admin, **When** they request the contact list, **Then** they receive a paginated list of contact messages sorted by newest first.
2. **Given** pagination parameters, **When** the admin requests a specific page, **Then** the response includes the requested page, page size, total count, and total pages.
3. **Given** a user with no token or a non-admin token, **When** they attempt to list contacts, **Then** the request is rejected with unauthorized or forbidden as appropriate.
4. **Given** an authenticated admin, **When** they request a single contact by identifier, **Then** they receive the full contact details.

---

### User Story 3 - Admin Marks Contact as Read (Priority: P3)

As an admin, I want to update a contact message’s status to read, so I can track which inquiries have been reviewed.

**Why this priority**: Read status supports inbox workflow but depends on messages existing and being listable first.

**Independent Test**: Authenticate as admin → open an unread contact → update status to read → subsequent list/detail views show read status.

**Acceptance Scenarios**:

1. **Given** an authenticated admin and an unread contact, **When** they update the status to read, **Then** the contact is persisted with read status.
2. **Given** a contact already marked read, **When** admin updates status to read again, **Then** the operation succeeds without error (idempotent).
3. **Given** a user with no token or a non-admin token, **When** they attempt to update contact status, **Then** the request is rejected with unauthorized or forbidden as appropriate.
4. **Given** an unknown contact identifier, **When** admin attempts to update status, **Then** the system responds with a clear not-found indication.

---

### Edge Cases

- What happens when the contact list is empty? (Return empty paginated result with zero total)
- What happens when pagination parameters are invalid? (Return validation error)
- What happens when message content is extremely long? (Enforce reasonable maximum length on submission)
- Can the same email submit multiple contacts? (Yes — each submission is a separate record)
- Does marking as read notify the customer? (No — out of scope for v1)
- Can admin revert read back to unread? (Out of scope for v1 — read is one-way unless added later)

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST allow anyone to submit a contact message without authentication.
- **FR-002**: Each contact submission MUST capture at minimum: sender name, email, and message body.
- **FR-003**: System MUST validate contact input (required fields, email format, length limits) before persisting.
- **FR-004**: New contact submissions MUST default to unread status.
- **FR-005**: System MUST restrict contact list, detail, and status update operations to authenticated admin users only.
- **FR-006**: Admin contact list MUST support pagination with page and limit parameters and return total count metadata.
- **FR-007**: Admin MUST be able to update a contact’s status from unread to read.
- **FR-008**: System MUST return appropriate error responses for unauthorized (401), forbidden (403), not found (404), and validation (400) cases.
- **FR-009**: Contact list MUST be ordered by submission time (newest first) by default.
- **FR-010**: Successful public submission MUST return a confirmation without exposing internal admin fields.

### Key Entities

- **Contact Message**: An inbound inquiry from a visitor with sender name, email, optional phone, message body, read status (unread or read), and submission timestamp.
- **Contact Status**: A simple lifecycle flag indicating whether an admin has reviewed the message (unread → read).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A visitor can submit a valid contact message and receive confirmation in under 30 seconds under normal conditions.
- **SC-002**: An admin can retrieve a paginated contact list and mark one message as read in under 1 minute using documented steps.
- **SC-003**: 100% of non-admin attempts to list or update contacts are rejected.
- **SC-004**: 100% of valid admin status updates persist and are visible on subsequent list or detail requests.
- **SC-005**: Contact list responses remain performant for catalogs of at least 1,000 messages via pagination (no unbounded full-list responses).

## Assumptions

- Contact submission is public (no login required), consistent with a storefront “Contact us” form.
- Optional phone number may be collected but is not required for v1.
- Status values are limited to unread and read; no replied, archived, or assigned states in v1.
- Admin authentication and role enforcement reuse the existing platform auth from user role management.
- Email notification to admins on new submissions is out of scope for v1 (manual inbox check only).
- Spam prevention beyond basic validation (rate limiting, CAPTCHA) is out of scope for v1.

## Dependencies

- Requires authenticated admin role from feature 003 (user role management).
- Complements feature 004 (API documentation) for Swagger exposure of public vs admin contact routes.

## Out of Scope

- Automated email notifications to admin or customer on submit/read
- Reply-to-customer workflow from within the platform
- Assigning contacts to specific admin users
- Deleting or archiving contact messages
- Customer portal to view submission history (requires auth)
- CAPTCHA, rate limiting, or anti-spam services
- Filtering or searching the admin contact list (may be a follow-up)
