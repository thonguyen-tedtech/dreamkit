# Feature Specification: Product Pre-Order

**Feature Branch**: `009-product-pre-order`

**Created**: 2026-08-04

**Status**: Draft

**Input**: User description: "implement pre-order product feature"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Admin enables pre-order on a product (Priority: P1)

An admin has a product that is out of stock (or not yet in stock) but wants to start taking orders ahead of its arrival. The admin marks the product as available for pre-order and sets an expected availability date, so customers can order it before stock exists.

**Why this priority**: Without an admin-facing way to turn pre-order on, no other part of the feature can function. This is the foundational capability.

**Independent Test**: Can be fully tested by an admin enabling pre-order with an expected availability date on a product with zero stock, and confirming the product now shows a "Pre-Order" state instead of "Out of Stock".

**Acceptance Scenarios**:

1. **Given** a product with 0 stock and pre-order disabled, **When** an admin enables pre-order and sets an expected availability date, **Then** the product becomes orderable and is marked as a pre-order item showing that date.
2. **Given** a product with pre-order enabled, **When** an admin disables pre-order, **Then** the product reverts to normal stock-based availability (orderable only if stock > 0).
3. **Given** an admin enabling pre-order, **When** they set an expected availability date in the past, **Then** the system rejects the change with a clear validation error.

---

### User Story 2 - Customer places a pre-order (Priority: P1)

A customer browsing the catalog finds a product marked "Pre-Order" and wants to reserve it. They add it to their order like any other product, see the expected availability date, and complete checkout with full payment collected up front, the same way a regular order works today.

**Why this priority**: This is the core value delivered to end customers — the entire reason the feature exists — and must work end-to-end for the feature to be usable.

**Independent Test**: Can be fully tested by placing an order for a product with pre-order enabled and 0 stock, and confirming the order is accepted, payment/total is calculated normally, and the resulting order is flagged as containing a pre-order item with the expected availability date recorded.

**Acceptance Scenarios**:

1. **Given** a product with pre-order enabled and 0 stock, **When** a customer orders it, **Then** the order is accepted (not rejected for insufficient stock), the customer is charged in full at checkout, and the order line item is flagged as a pre-order with the expected availability date.
2. **Given** a product with pre-order enabled and some stock already available (e.g., partial inventory arrived), **When** a customer orders a quantity greater than current stock, **Then** the order is still accepted as a pre-order for the full quantity requested.
3. **Given** a product with pre-order disabled and 0 stock, **When** a customer attempts to order it, **Then** the order is rejected for insufficient stock, exactly as today.
4. **Given** an order containing a mix of regular in-stock items and pre-order items, **When** the order is placed, **Then** in-stock items decrement stock immediately as today, while pre-order items do not decrement stock below zero and are tracked as pending fulfillment.

---

### User Story 3 - Admin fulfills arrived pre-orders (Priority: P2)

Once new stock for a pre-order product arrives, an admin updates the product's stock quantity. Orders that were placed as pre-orders for that product should become visible as ready to fulfill, and the admin can mark them as fulfilled/shipped.

**Why this priority**: Completes the lifecycle so pre-orders don't remain in limbo forever, but the business can operate manually (checking orders directly) for a short time without this, making it lower priority than placing and accepting pre-orders.

**Independent Test**: Can be fully tested by adding stock to a pre-order product that has pending pre-order line items, and confirming those pending items are surfaced to the admin as ready to fulfill.

**Acceptance Scenarios**:

1. **Given** a product with pending pre-order line items and 0 stock, **When** an admin increases the product's stock, **Then** pending pre-order line items for that product (up to the newly available quantity) are marked as ready to fulfill.
2. **Given** a pre-order line item marked ready to fulfill, **When** an admin marks the order as shipped, **Then** the order status updates and the reserved stock is deducted from the product's stock count.

---

### User Story 4 - Customer views and cancels a pending pre-order (Priority: P3)

A customer who placed a pre-order wants to check its status or change their mind before it ships.

**Why this priority**: Improves customer confidence and reduces support burden, but the feature is usable end-to-end without self-service cancellation (support could handle it manually) — hence lower priority.

**Independent Test**: Can be fully tested by a customer viewing their order history, seeing a pending pre-order's expected availability date, and cancelling it before fulfillment, confirming any charge is refunded.

**Acceptance Scenarios**:

1. **Given** a customer has a pending (not yet fulfilled) pre-order, **When** they view their order history, **Then** the pre-order line item clearly shows its pending status and expected availability date.
2. **Given** a customer has a pending pre-order, **When** they cancel it before it is marked ready to fulfill, **Then** the order (or line item) is cancelled and any amount charged is refunded.
3. **Given** a pre-order line item has already been marked ready to fulfill or shipped, **When** a customer attempts to cancel it, **Then** the cancellation is rejected with a clear explanation.

---

### Edge Cases

- What happens if an admin disables pre-order on a product that still has pending (unfulfilled) pre-order orders? Existing pending pre-orders remain valid and tracked; only new orders are affected (no more pre-orders can be placed once disabled).
- What happens if an admin deletes or discontinues a product that has pending pre-orders? The system must block deletion (or require explicit resolution of pending pre-orders first) to avoid orphaning paid orders.
- What happens when stock arrives but is less than the total quantity pending in pre-orders? Pre-order line items are marked ready to fulfill on a first-come, first-served basis (oldest order first) up to the available quantity; the remainder stays pending.
- How does the system handle a pre-order product whose expected availability date passes without stock arriving? The date is informational only; the pre-order remains pending until an admin updates stock — no automatic cancellation occurs.
- What happens if a customer orders a mix of quantities where part is covered by existing stock and part requires pre-order? The in-stock portion is treated as a normal (immediately fulfillable) line, and the remainder is tracked as pending pre-order, per Acceptance Scenario 2 of User Story 2.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST allow an admin to mark a product as available for pre-order, independent of the product's current stock count.
- **FR-002**: System MUST require an expected availability date when enabling pre-order on a product, and MUST reject dates that are not in the future.
- **FR-003**: System MUST allow an admin to disable pre-order on a product at any time, without affecting already-placed pre-orders.
- **FR-004**: System MUST allow customers to order a product that has pre-order enabled even when its stock is insufficient or zero, instead of rejecting the order for insufficient stock.
- **FR-005**: System MUST NOT allow ordering a product beyond available stock when that product does not have pre-order enabled (existing behavior is preserved).
- **FR-006**: System MUST calculate pricing and collect full payment for pre-order line items at the time the order is placed, the same as for regular in-stock orders.
- **FR-007**: System MUST record, for each order line item that was fulfilled via pre-order, the fact that it was a pre-order and the expected availability date that was shown to the customer at order time.
- **FR-008**: System MUST track the fulfillment status of each pre-order line item (e.g., pending, ready to fulfill, shipped) separately from the order's overall status.
- **FR-009**: System MUST NOT reduce a product's stock count below zero when accepting pre-orders; stock only decrements down to zero from pre-order acceptance, with any pre-ordered quantity beyond available stock tracked as pending demand.
- **FR-010**: When an admin increases a product's stock, the system MUST identify pending pre-order line items for that product and mark them ready to fulfill, in order of oldest order first, up to the quantity of newly available stock.
- **FR-011**: System MUST allow an admin to mark a ready-to-fulfill pre-order line item as shipped, at which point the corresponding stock is deducted.
- **FR-012**: System MUST allow a customer to view the pending/ready/shipped status and expected availability date of their own pre-order line items.
- **FR-013**: System MUST allow a customer to cancel a pre-order line item while it is still pending, and MUST reject cancellation attempts once it has been marked ready to fulfill or shipped.
- **FR-014**: System MUST refund any amount charged for a pre-order line item that is successfully cancelled.
- **FR-015**: System MUST prevent deleting or discontinuing a product that has pending or ready-to-fulfill pre-order line items until those are resolved (fulfilled or cancelled).

### Key Entities

- **Product**: Gains a pre-order state (enabled/disabled) and an expected availability date, used to determine whether the product can be ordered beyond current stock.
- **Order / Order Line Item**: Gains a flag indicating whether the line item was placed as a pre-order, the expected availability date captured at order time, and a fulfillment status (pending, ready to fulfill, shipped, cancelled) tracked independently of stock-backed line items.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Admins can enable pre-order on an out-of-stock product and have it visible as orderable to customers in under 1 minute.
- **SC-002**: Customers can complete a pre-order checkout in the same amount of time and number of steps as a regular in-stock checkout.
- **SC-003**: 100% of orders placed for out-of-stock, non-pre-order-enabled products are still correctly rejected (no regression to existing stock enforcement).
- **SC-004**: When stock for a pre-order product arrives, 100% of eligible pending pre-orders (up to the quantity received) are correctly identified as ready to fulfill without manual cross-referencing by the admin.
- **SC-005**: Customers can view the status of any of their pre-orders and successfully cancel an eligible one in under 2 minutes.

## Assumptions

- Pre-order is a per-product, admin-controlled setting (not an automatic backorder triggered purely by stock reaching zero).
- Customers are charged in full at the time of placing a pre-order, matching today's checkout flow — no partial deposits or deferred/authorization-only payment capture are introduced.
- The expected availability date is informational and does not trigger any automatic system action (such as auto-cancellation) if it passes without stock arriving.
- Notifying customers when their pre-order becomes ready to fulfill or ships is expected to reuse the existing email notification capability; the exact message content is an implementation detail.
- Refunds for cancelled pre-orders are processed through whatever payment/refund mechanism the store already uses for cancelled regular orders; this feature does not introduce a new payment provider.
- "Ready to fulfill" allocation across multiple pending pre-orders for the same product uses order placement time (oldest first) as the sole tie-breaker, with no separate priority tiers (e.g., no VIP customer preference).
